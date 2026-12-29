from fastapi.testclient import TestClient

from app.config import REPO_ROOT
from app.content import read_content
from app.domain.answers import Verdict, check_answer
from app.drills import word_drill

FOOD = "pl.words.food"


def _part(client: TestClient, code: str) -> dict[str, int]:
    sections = client.get("/api/home").json()["sections"]
    parts = (part for section in sections for topic in section["topics"] for part in topic["parts"])
    found: dict[str, int] = next(part for part in parts if part["code"] == code)
    return found


def test_every_list_of_words_makes_a_drill() -> None:
    for page in read_content(REPO_ROOT / "content").words:
        drill = word_drill(page)
        assert len(drill) >= len(page.words) * 0.3, page.skill
        for item in drill:
            assert len(item.options) >= 3, item.id
            right = [x for x in item.options if check_answer(x, item.accepted) is Verdict.CORRECT]
            assert right == item.accepted, item.id


def test_optional_phrases_do_not_change_the_progress(client: TestClient) -> None:
    before = _part(client, FOOD)
    assert before["more"] > 0
    phrases = client.get(f"/api/skills/{FOOD}?more=true").json()["exercises"]
    main = client.get(f"/api/skills/{FOOD}").json()["exercises"]
    assert len(phrases) == before["more"]
    assert not {item["id"] for item in phrases} & {item["id"] for item in main}

    first = phrases[0]
    answer = client.post(f"/api/exercises/{first['id']}/attempts", json={"answer": "?"})
    assert answer.status_code == 201
    after = _part(client, FOOD)
    assert after["answered"] == before["answered"]
    assert after["more_answered"] == 1
