"""A new language must need only content. If this test needs a code change, stop and think."""

import shutil
from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import Connection
from sqlalchemy.orm import Session

from app.config import REPO_ROOT
from app.content import load_content, read_content
from tests.conftest import Clock

SECOND_LANGUAGE = Path(__file__).parent / "second_language"


def test_a_made_up_language_works(
    client: TestClient, connection: Connection, clock: Clock, tmp_path: Path
) -> None:
    content = shutil.copytree(REPO_ROOT / "content", tmp_path / "content")
    shutil.copytree(SECOND_LANGUAGE, content, dirs_exist_ok=True)
    client.post("/api/exercises/pl-acc-001/attempts", json={"answer": "a"})
    with Session(connection, join_transaction_mode="create_savepoint") as session:
        load_content(session, read_content(content))
        session.commit()

    client.patch("/api/me", json={"level": "A2", "exam": "pl.exam.b1"})
    assert [item["code"] for item in client.get("/api/languages").json()][-1] == "xx"
    me = client.patch("/api/me", json={"target_language": "xx"}).json()
    # A new language starts from its own first question.
    assert (me["target_language"], me["level"], me["exam"]) == ("xx", None, None)
    home = client.get("/api/home").json()
    assert home["language"] == "xx"
    assert [topic["total"] for topic in home["sections"][0]["topics"]] == [1, 0]
    # No keys were written for it, so the home screen does not show them.
    assert home["keys"] == {"found": 0, "total": 0}
    assert [level["code"] for level in home["levels"]] == ["one", "two"]
    assert client.get("/api/skills/xx.start.mi/rule").json()["singular"][0]["form"] == "[mi]tano"

    result = client.post("/api/exercises/xx-1/attempts", json={"answer": "mi"}).json()
    assert result["solution"] == "Ka sötano ö."
    # Mistakes of another language wait until the user returns to it.
    clock.now += timedelta(days=1)
    assert [item["id"] for item in client.get("/api/reviews/due").json()] == ["xx-1"]

    client.patch("/api/me", json={"level": "one"})
    me = client.patch("/api/me", json={"target_language": "pl"}).json()
    assert (me["level"], me["exam"]) == ("A2", "pl.exam.b1")
    assert [item["id"] for item in client.get("/api/reviews/due").json()] == ["pl-acc-001"]
    assert client.patch("/api/me", json={"target_language": "xx"}).json()["level"] == "one"
    assert client.patch("/api/me", json={"target_language": "zz"}).status_code == 422


def test_german_has_its_own_topics(client: TestClient) -> None:
    client.patch("/api/me", json={"target_language": "de", "level": "A0"})
    home = client.get("/api/home").json()
    assert (home["letters"], home["exams"], home["due"]) == ("äöüß", [], 0)
    assert home["next_topic"]["code"] == "de.sounds.alphabet"
    answer = client.post("/api/exercises/de-acc-001/attempts", json={"answer": "einen"}).json()
    assert answer["verdict"] == "correct"


def test_spanish_has_its_own_topics(client: TestClient) -> None:
    client.patch("/api/me", json={"target_language": "es", "level": "A0"})
    home = client.get("/api/home").json()
    assert (home["exams"], home["due"], home["next_topic"]["code"]) == ([], 0, "es.sounds.marks")
    assert [level["code"] for level in home["levels"]] == ["A0", "A1", "A2", "B1"]
    item = client.get("/api/languages/es").json()
    assert item["title"] == "Испанский"
