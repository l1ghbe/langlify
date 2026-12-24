from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.config import get_settings
from app.content import StoryAnswer, read_content
from tests.conftest import Clock

URL = "/api/stories/pl.story.cafe"


def test_an_answer_is_hidden_until_its_step_is_behind(client: TestClient) -> None:
    story = client.get(URL).json()
    assert (story["step"], story["is_completed"]) == (0, False)
    number = next(n for n, step in enumerate(story["steps"]) if step["kind"] == "answer")
    assert story["steps"][number]["text"] is None

    wrong = client.post(f"{URL}/steps/{number}/answer", json={"answer": "a"}).json()
    assert (wrong["verdict"], wrong["text"]) == ("wrong", "Poproszę kawę.")
    assert client.post(f"{URL}/steps/0/answer", json={"answer": "a"}).status_code == 404
    assert client.post(f"{URL}/steps/99/answer", json={"answer": "a"}).status_code == 404

    assert client.put(f"{URL}/progress", json={"step": number + 1}).status_code == 204
    story = client.get(URL).json()
    assert (story["step"], story["steps"][number]["text"]) == (number + 1, "Poproszę kawę.")


def test_a_typed_answer_needs_its_marks(client: TestClient) -> None:
    steps = client.get(URL).json()["steps"]
    number = next(n for n, x in enumerate(steps) if x["kind"] == "answer" and not x["options"])
    for answer, verdict in (("Szarlotkę ", "correct"), ("szarlotke", "missing_marks")):
        sent = client.post(f"{URL}/steps/{number}/answer", json={"answer": answer})
        assert sent.json()["verdict"] == verdict


def test_a_finished_story_stays_finished(client: TestClient, clock: Clock) -> None:
    def cafe() -> dict[str, Any]:
        stories = client.get("/api/home").json()["stories"]
        found: dict[str, Any] = next(x for x in stories if x["code"] == "pl.story.cafe")
        return found

    first = cafe()
    assert first["step"] == 0
    client.put(f"{URL}/progress", json={"step": first["total"]})
    clock.now += timedelta(days=1)
    client.put(f"{URL}/progress", json={"step": 0})
    first = cafe()
    assert (first["step"], first["is_completed"]) == (0, True)
    assert client.put(f"{URL}/progress", json={"step": 99}).status_code == 404
    assert client.get("/api/stories/nope").status_code == 404


def test_every_story_is_tapped_and_typed() -> None:
    for story in read_content(get_settings().content_dir).stories:
        answers = [step for step in story.steps if isinstance(step, StoryAnswer)]
        assert {bool(step.options) for step in answers} == {True, False}, story.story
        places = {step.options.index(step.accepted[0]) for step in answers if step.options}
        assert len(places) > 1, story.story
