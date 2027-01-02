from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient

from app.config import get_settings
from app.content import ExamTest, read_content
from tests.conftest import Clock

URL = "/api/exams/pl.exam.b1/tests/first"


def mock_exam() -> ExamTest:
    [page] = read_content(get_settings().content_dir).exams
    return page.tests[0]


def right_answers(part: str) -> dict[str, str]:
    [found] = [item for item in mock_exam().parts if item.part == part]
    return {key: question.answer for key, question in found.questions.items()}


def start(client: TestClient, part: str) -> dict[str, Any]:
    response = client.post(f"{URL}/parts/{part}/start")
    assert response.status_code == 200
    test: dict[str, Any] = response.json()
    return test


def send(client: TestClient, part: str, answers: dict[str, str], *, is_finished: bool) -> Any:
    body = {"answers": answers, "is_finished": is_finished}
    return client.put(f"{URL}/parts/{part}/answers", json=body)


def test_tasks_are_hidden_until_their_time_starts(client: TestClient) -> None:
    test = client.get(URL).json()
    assert [part["state"] for part in test["parts"]] == ["waiting"] * 3
    assert not any(part["tasks"] for part in test["parts"])
    assert client.post(f"{URL}/parts/reading/start").status_code == 409
    assert client.post(f"{URL}/parts/nope/start").status_code == 404

    listening, reading, _ = start(client, "listening")["parts"]
    assert listening["seconds_left"] == listening["minutes"] * 60
    assert set(listening["tasks"][0]["questions"][0]) == {"id", "text", "prompt", "options"}
    assert reading["tasks"] == []


def test_the_result_comes_only_after_the_last_part(client: TestClient, clock: Clock) -> None:
    for part in ("listening", "reading"):
        start(client, part)
        test = send(client, part, right_answers(part), is_finished=True).json()
        assert all(item["right"] is None and not item["results"] for item in test["parts"])
    start(client, "grammar")
    answers = right_answers("grammar") | {
        "typing/6": " Tobie. ",  # Also right, and the form of writing does not matter.
        "typing/4": "historia",  # The letters matter.
        "choice/1": "ciekawy",
    }
    test = send(client, "grammar", answers, is_finished=True).json()
    assert test["is_finished"]
    assert [part["right"] for part in test["parts"]] == [12, 12, 18]
    wrong = [item["id"] for item in test["parts"][2]["results"] if not item["is_right"]]
    assert wrong == ["choice/1", "typing/4"]

    clock.now += timedelta(days=1)
    again = start(client, "listening")
    assert not again["is_finished"]
    assert [item["right"]["grammar"] for item in again["earlier"]] == [18]


def test_the_server_keeps_the_time(client: TestClient, clock: Clock) -> None:
    start(client, "listening")
    clock.now += timedelta(minutes=5)
    some = dict(list(right_answers("listening").items())[:3]) | {"nope/a": "x"}
    assert send(client, "listening", some, is_finished=False).status_code == 200
    # Pressed twice, or opened again: the clock goes on.
    listening = start(client, "listening")["parts"][0]
    assert listening["seconds_left"] == (listening["minutes"] - 5) * 60
    assert len(listening["answers"]) == 3

    # The last answers were on their way.
    clock.now += timedelta(minutes=listening["minutes"] - 5, seconds=5)
    assert send(client, "listening", some, is_finished=False).status_code == 200
    clock.now += timedelta(seconds=10)
    assert send(client, "listening", {}, is_finished=True).status_code == 409
    listening, reading, _ = client.get(URL).json()["parts"]
    assert (listening["state"], reading["state"]) == ("done", "waiting")
    assert len(listening["answers"]) == 3


def test_an_unfinished_try_can_be_dropped(client: TestClient) -> None:
    start(client, "listening")
    test = client.delete(URL).json()
    assert not test["is_started"]
    for part in ("listening", "reading", "grammar"):
        start(client, part)
        send(client, part, {}, is_finished=True)
    test = client.delete(URL).json()
    assert test["is_finished"]
    assert [part["right"] for part in test["parts"]] == [0, 0, 0]
    assert client.get("/api/exams/nope/tests/first").status_code == 404


def test_right_options_are_not_always_in_the_same_place() -> None:
    [page] = read_content(get_settings().content_dir).exams
    for test in page.tests:
        for part in test.parts:
            places = [q.options.index(q.answer) for q in part.questions.values() if q.options]
            most = max(places.count(place) for place in set(places))
            assert most <= len(places) / 2, (test.id, part.part)


def test_the_second_test_is_as_long_as_the_exam_and_has_its_own_result(client: TestClient) -> None:
    [page] = read_content(get_settings().content_dir).exams
    minutes = {part.code: (part.minutes, part.points) for part in page.parts}
    for part in page.tests[1].parts:
        # One point for one answer, as many as at the exam.
        assert (part.minutes, len(part.questions)) == minutes[part.part]

    start(client, "listening")
    second = client.get(URL.replace("first", "second")).json()
    assert not second["is_started"]
    assert client.get(URL).json()["is_started"]


def test_only_a_shorter_exam_says_that_it_is_shorter(client: TestClient) -> None:
    assert client.get(URL).json()["is_full"] is False
    assert client.get(URL.replace("first", "second")).json()["is_full"] is True
