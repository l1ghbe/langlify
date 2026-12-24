from collections import Counter
from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import Connection, text

from app.config import get_settings
from app.content import LevelPage, read_content
from tests.conftest import Clock

URL = "/api/levels/A1"


def level_pages() -> dict[str, LevelPage]:
    return {page.level: page for page in read_content(get_settings().content_dir).levels}


def right_answers(level: str) -> dict[str, dict[str, str]]:
    return {
        area.code: {key: question.answer for key, question in area.questions.items()}
        for area in level_pages()[level].areas
    }


def test_the_page_does_not_tell_the_answers(client: TestClient) -> None:
    page = client.get(URL).json()
    assert page["latest"] is None
    question = page["areas"][0]["tasks"][0]["questions"][0]
    assert set(question) == {"id", "text", "prompt", "options"}
    assert client.get("/api/levels/C9").status_code == 404


def test_the_result_says_what_to_repeat(client: TestClient, clock: Clock) -> None:
    answers = right_answers("A1")
    first = client.post(f"{URL}/test", json={"answers": answers}).json()["latest"]
    assert first["to_repeat"] == []
    assert [area["right"] for area in first["areas"]] == [len(area) for area in answers.values()]

    clock.now += timedelta(days=1)
    grammar = answers["grammar"] | {"choose/1": "czas", "nope/1": "x"}
    del answers["reading"]
    sent = {"answers": answers | {"grammar": grammar}}
    latest = client.post(f"{URL}/test", json=sent).json()["latest"]
    result = {area["code"]: area for area in latest["areas"]}
    assert result["reading"]["right"] == 0
    assert result["grammar"]["right"] == len(grammar) - 2
    assert "nope/1" not in result["grammar"]["answers"]
    # The genitive was wrong twice: in grammar and in a text.
    assert latest["to_repeat"][0] == "pl.case.genitive"
    assert "pl.case.locative" not in latest["to_repeat"]
    # The latest try is shown again after a reload.
    assert client.get(URL).json()["latest"] == latest


def test_after_the_last_topic_comes_the_test_and_then_the_next_level(
    client: TestClient, connection: Connection, clock: Clock
) -> None:
    client.patch("/api/me", json={"level": "A1"})

    def checkpoint() -> dict[str, str] | None:
        result: dict[str, str] | None = client.get("/api/home").json()["checkpoint"]
        return result

    def finish(level: str) -> None:
        """Every exercise of the level has an answer."""
        connection.execute(
            text(
                "insert into attempts (user_id, exercise_id, answer, verdict)"
                " select users.id, exercises.id, '', 'correct' from users, exercises"
                " join skills on skills.code = exercises.skill_code"
                " where skills.language = 'pl' and skills.level = :level and exercises.is_active"
            ),
            {"level": level},
        )

    assert checkpoint() is None
    finish("A1")
    assert checkpoint() == {"kind": "test", "level": "A1"}
    client.post(f"{URL}/test", json={"answers": {}})
    assert checkpoint() == {"kind": "again", "level": "A1"}
    clock.now += timedelta(days=1)
    client.post(f"{URL}/test", json={"answers": right_answers("A1")})
    assert checkpoint() == {"kind": "next", "level": "A2"}
    client.patch("/api/me", json={"level": "A2"})
    assert checkpoint() is None
    client.patch("/api/me", json={"level": "B1"})
    finish("B1")
    assert checkpoint() == {"kind": "exam", "level": "B1"}


def test_a_level_with_a_mock_exam_has_no_other_test(client: TestClient) -> None:
    assert client.get("/api/levels/B1").json()["areas"] == []
    assert client.post("/api/levels/B1/test", json={"answers": {}}).status_code == 404


def test_the_right_answer_is_not_always_in_the_same_place() -> None:
    for page in level_pages().values():
        questions = [item for area in page.areas for item in area.questions.values()]
        places = Counter(item.options.index(item.answer) for item in questions if item.options)
        if places:
            assert max(places.values()) < sum(places.values()) / 2, page.level


def test_a_text_for_a_level_is_kept_and_a_story_is_offered(client: TestClient) -> None:
    page = client.get("/api/levels/A1").json()
    written = next(prompt for prompt in page["prompts"] if prompt["words"])
    spoken = next(prompt for prompt in page["prompts"] if not prompt["words"])
    url = "/api/levels/A1/prompts"
    sent = client.put(f"{url}/{written['id']}/draft", json={"text": "Cześć!", "checked": [0]})
    assert sent.json() == {"text": "Cześć!", "checked": [0]}
    again = client.get("/api/levels/A1").json()
    assert next(x for x in again["prompts"] if x["id"] == written["id"])["draft"] == sent.json()
    # What is said is not written down.
    assert client.put(f"{url}/{spoken['id']}/draft", json={"text": ""}).status_code in (404, 422)
    items = [item for group in page["groups"] for item in group["items"]]
    assert any("pl.story.bench" in item["stories"] for item in items)
