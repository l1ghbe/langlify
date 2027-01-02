"""Recorded speech: every text with a button to listen has its file."""

import json

from fastapi.testclient import TestClient

from app.config import REPO_ROOT
from app.content import read_content
from app.speech import file_name, recording, spoken_lines

CONTENT = REPO_ROOT / "content"


def test_every_spoken_text_has_a_recording_and_nothing_else_does() -> None:
    # A language without an archive has no voice yet. The device reads it aloud.
    recorded = json.loads((CONTENT / "audio.json").read_text())
    lines = [line for line in spoken_lines(read_content(CONTENT)) if line.language in recorded]
    silent = [
        line.text for line in lines if not recording(CONTENT, line.language, line.text).is_file()
    ]
    assert not silent, "Run tools/audio.py fetch. For new texts: tools/record_speech.py"
    needed = {(line.language, file_name(line.text)) for line in lines}
    stored = {(path.parts[-3], path.name) for path in CONTENT.glob("*/audio/*.m4a")}
    assert stored == needed


def test_a_recording_is_sent(visitor: TestClient) -> None:
    [line, *_] = spoken_lines(read_content(CONTENT, "pl"))
    response = visitor.get("/api/speech/pl", params={"text": line.text})
    assert response.status_code == 200
    assert response.headers["content-type"] == "audio/mp4"
    assert response.content[4:8] == b"ftyp"


def test_other_texts_and_languages_are_not_found(visitor: TestClient) -> None:
    assert visitor.get("/api/speech/pl", params={"text": "../course.json"}).status_code == 404
    assert visitor.get("/api/speech/..", params={"text": "sklep"}).status_code in (404, 422)
    assert visitor.get("/api/speech/PL", params={"text": "sklep"}).status_code == 422


def test_a_sentence_to_hear_is_not_shown_before_the_answer(client: TestClient) -> None:
    items = client.get("/api/skills/pl.words.shopping").json()["exercises"]
    reply, heard = items[10], items[12]
    assert (reply["kind"], heard["kind"]) == ("reply", "listen")
    assert reply["is_translation_hidden"] and heard["is_translation_hidden"]
    assert not items[0]["is_translation_hidden"]
    sound = client.get(f"/api/exercises/{heard['id']}/speech")
    assert sound.headers["content-type"] == "audio/mp4"
    solution = next(
        file.sentences[0].solution
        for file in read_content(CONTENT, "pl").skills
        if file.skill == "pl.words.shopping"
    )
    assert solution not in str(items)
    # The text of a translation is a secret too, so other exercises have no sound.
    assert client.get(f"/api/exercises/{items[0]['id']}/speech").status_code == 404


def test_a_reply_is_checked(client: TestClient) -> None:
    item = client.get("/api/skills/pl.words.shopping").json()["exercises"][10]
    path = f"/api/exercises/{item['id']}/attempts"
    assert client.post(path, json={"answer": "Kartą, proszę."}).json()["verdict"] == "correct"
    wrong = client.post(path, json={"answer": "Tak, jest tani."}).json()
    assert (wrong["verdict"], wrong["solution"]) == ("wrong", "Kartą, proszę.")
