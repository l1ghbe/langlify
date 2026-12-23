"""Recorded speech: every text with a button to listen has its file."""

from fastapi.testclient import TestClient

from app.config import REPO_ROOT
from app.content import read_content
from app.speech import file_name, recording, spoken_lines

CONTENT = REPO_ROOT / "content"


def test_every_spoken_text_has_a_recording_and_nothing_else_does() -> None:
    lines = list(spoken_lines(read_content(CONTENT)))
    silent = [
        line.text for line in lines if not recording(CONTENT, line.language, line.text).is_file()
    ]
    assert not silent, "Run tools/record_speech.py"
    needed = {(line.language, file_name(line.text)) for line in lines}
    stored = {(path.parts[-3], path.name) for path in CONTENT.glob("*/audio/*")}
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
