"""A new language must need only content. If this test needs a code change, stop and think."""

import shutil
from datetime import timedelta
from pathlib import Path

from fastapi.testclient import TestClient
from sqlalchemy import Connection, update
from sqlalchemy.orm import Session

from app.config import REPO_ROOT
from app.content import load_content, read_content
from app.db.models import User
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
        session.execute(update(User).values(target_language="xx"))
        session.commit()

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
