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
    content = read_content(get_settings().content_dir)
    [page], [course] = content.exams, content.courses
    grammar = [topic.code for section in course.sections[:2] for topic in section.topics]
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
    assert set(task["questions"][0]) == {"id", "text", "options"}

    first = {question["id"]: question["options"][0] for question in task["questions"]}
    result = client.post(f"{url}/tasks/{task['id']}/check", json={"answers": first}).json()
    assert [item["is_right"] for item in result] == [False, True, False, True]
    assert all(item["why"] and item["answer"] for item in result)

    right = {item["id"]: item["answer"] for item in result}
    result = client.post(f"{url}/tasks/{task['id']}/check", json={"answers": right}).json()
    assert all(item["is_right"] for item in result)


def test_a_task_needs_all_answers_and_a_known_part(client: TestClient) -> None:
    url = f"/api/exams/{EXAM}/parts"
    assert client.get(f"{url}/speaking").status_code == 404
    assert client.post(f"{url}/reading/tasks/nope/check", json={"answers": {}}).status_code == 404
    assert client.post(f"{url}/reading/tasks/letter/check", json={"answers": {}}).status_code == 422
    parts = client.get(f"/api/exams/{EXAM}").json()["parts"]
    practised = [part["code"] for part in parts if part["has_practice"]]
    assert practised == ["listening", "reading"]
    assert sorted(client.get("/api/home").json()["exams"][0]["practice"]) == practised
