from fastapi.testclient import TestClient

from app.config import get_settings
from app.content import read_content

EXAM = "pl.exam.b1"


def test_the_page_tells_what_to_know_and_when_it_was_checked(client: TestClient) -> None:
    page = client.get(f"/api/exams/{EXAM}").json()
    assert [part["code"] for part in page["parts"]] == [
        "listening",
        "reading",
        "grammar",
        "writing",
        "speaking",
    ]
    assert page["pass_percent"] == 50
    assert page["checked_on"]
    assert page["groups"][0]["items"][0]["topic"] == "pl.case.nominative"
    assert client.get("/api/exams/nope").status_code == 404


def test_written_parts_take_the_time_of_the_written_exam() -> None:
    [page] = read_content(get_settings().content_dir).exams
    *written, oral = page.parts
    assert sum(part.minutes for part in written) == page.written_minutes
    assert oral.minutes == page.oral_minutes


def test_every_grammar_topic_of_the_app_is_in_the_exam() -> None:
    content = read_content(get_settings().content_dir, "pl")
    [page], [course] = content.exams, content.courses
    grammar = [
        topic.code for topic in course.topics if topic.code.startswith(("pl.case.", "pl.verb."))
    ]
    assert grammar
    assert set(grammar) <= set(page.topics)


def test_the_date_belongs_to_its_exam(client: TestClient) -> None:
    first, second = (
        item["first"] for item in client.get(f"/api/exams/{EXAM}").json()["sessions"][:2]
    )
    # A date without an exam, and a day when there is no exam.
    assert client.patch("/api/me", json={"exam_date": first}).status_code == 422
    wrong = {"exam": EXAM, "exam_date": "2027-01-01"}
    assert client.patch("/api/me", json=wrong).status_code == 422
    assert client.get("/api/me").json()["exam"] is None

    me = client.patch("/api/me", json={"exam": EXAM, "exam_date": first}).json()
    assert (me["exam"], me["exam_date"]) == (EXAM, first)
    assert client.patch("/api/me", json={"exam_date": second}).json()["exam_date"] == second
    # The same goal again keeps the date, no goal removes it.
    assert client.patch("/api/me", json={"exam": EXAM}).json()["exam_date"] == second
    assert client.patch("/api/me", json={"exam": None}).json()["exam_date"] is None


def test_a_task_hides_its_answers_until_they_are_checked(client: TestClient) -> None:
    url = f"/api/exams/{EXAM}/parts/reading"
    task = client.get(url).json()["tasks"][0]
    assert set(task["questions"][0]) == {"id", "text", "prompt", "options"}

    first = {question["id"]: question["options"][0] for question in task["questions"]}
    result = client.post(f"{url}/tasks/{task['id']}/check", json={"answers": first}).json()
    assert [item["is_right"] for item in result] == [False, True, False, True]
    assert all(item["why"] and item["answer"] for item in result)

    right = {item["id"]: item["answer"] for item in result}
    result = client.post(f"{url}/tasks/{task['id']}/check", json={"answers": right}).json()
    assert all(item["is_right"] for item in result)


def test_a_task_needs_all_answers_and_a_known_part(client: TestClient) -> None:
    url = f"/api/exams/{EXAM}/parts"
    assert client.get(f"{url}/grammar").status_code == 404
    assert client.post(f"{url}/reading/tasks/nope/check", json={"answers": {}}).status_code == 404
    assert client.post(f"{url}/reading/tasks/letter/check", json={"answers": {}}).status_code == 422
    parts = client.get(f"/api/exams/{EXAM}").json()["parts"]
    practised = [part["code"] for part in parts if part["has_practice"]]
    assert practised == ["listening", "reading", "writing", "speaking"]
    in_home = client.get("/api/home").json()["exams"][0]["practice"]
    assert sorted(in_home) == sorted(practised)


def test_a_draft_is_kept(client: TestClient) -> None:
    url = f"/api/exams/{EXAM}/parts"
    prompt = client.get(f"{url}/writing").json()["prompts"][0]
    assert prompt["draft"] == {"text": "", "checked": []}

    address = f"{url}/writing/prompts/{prompt['id']}/draft"
    client.put(address, json={"text": "Cześć!", "checked": []})
    # An unknown point of the checklist is ignored.
    saved = client.put(address, json={"text": "Cześć, Aniu!", "checked": [1, 0, 99]}).json()
    assert saved == {"text": "Cześć, Aniu!", "checked": [0, 1]}
    first, second, _ = client.get(f"{url}/writing").json()["prompts"]
    assert first["draft"] == saved
    assert second["draft"]["text"] == ""

    assert client.put(address, json={"text": "a" * 10_001, "checked": []}).status_code == 422
    # What is said is not written down.
    spoken = f"{url}/speaking/prompts/home/draft"
    assert client.put(spoken, json={"text": "", "checked": []}).status_code == 404


def test_samples_are_long_enough() -> None:
    [page] = read_content(get_settings().content_dir).exams
    for practice in page.practice:
        for prompt in practice.prompts:
            length = len(" ".join(prompt.sample).split())
            assert length >= (prompt.words or 30), prompt.id
