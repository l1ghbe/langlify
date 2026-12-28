from datetime import timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Connection, select
from sqlalchemy.orm import Session

from app.config import Settings, get_jwt_secret
from app.db.models import Attempt, RefreshToken, User
from tests.conftest import Clock

ANNA = {
    "name": " Anna ",
    "email": "Anna@Example.com",
    "password": "correct horse",
    "base_language": "ru",
}
POLISH = {"target_language": "pl"}
BEN = {**ANNA, "name": "Ben", "email": "ben@example.com"}


def sign_up(client: TestClient, who: dict[str, str] = ANNA) -> dict[str, Any]:
    response = client.post("/api/auth/sign-up", json=who)
    assert response.status_code == 201, response.text
    me: dict[str, Any] = response.json()
    return me


def sign_in(client: TestClient, password: str = ANNA["password"]) -> int:
    sent = {"email": "anna@example.com", "password": password}
    status: int = client.post("/api/auth/sign-in", json=sent).status_code
    return status


def test_nothing_works_before_signing_in(visitor: TestClient) -> None:
    assert visitor.get("/api/app").json() == {"product_name": "Langlify"}
    for url in (
        "me",
        "home",
        "reviews/due",
        "exams/pl.exam.b1/tests/first",
        "stories/pl.story.cafe",
    ):
        assert visitor.get(f"/api/{url}").status_code == 401, url
    assert visitor.patch("/api/me", json={"level": "A1"}).status_code == 401


def test_sign_up_opens_the_app(visitor: TestClient) -> None:
    me = sign_up(visitor)
    assert (me["name"], me["email"], me["level"]) == ("Anna", "anna@example.com", None)
    # Nothing to show until a language is chosen.
    assert me["target_language"] is None
    assert visitor.get("/api/home").status_code == 409
    assert visitor.patch("/api/me", json={"target_language": "pl"}).status_code == 200
    assert visitor.get("/api/home").json()["language"] == "pl"
    assert visitor.get("/api/me").json()["email"] == "anna@example.com"
    # The same address in other letters is the same account.
    taken = visitor.post("/api/auth/sign-up", json={**ANNA, "email": "ANNA@example.com"})
    assert (taken.status_code, taken.json()["detail"]) == (409, "email_taken")
    for wrong in ({"password": "short"}, {"email": "anna"}, {"name": "  "}):
        assert visitor.post("/api/auth/sign-up", json=BEN | wrong).status_code == 422


def test_cookies_are_closed_to_scripts(visitor: TestClient) -> None:
    response = visitor.post("/api/auth/sign-up", json=ANNA)
    cookies = response.headers.get_list("set-cookie")
    assert len(cookies) == 2
    assert all("HttpOnly" in cookie and "SameSite=lax" in cookie for cookie in cookies)
    assert ANNA["password"] not in response.text


def test_the_first_account_takes_the_progress_made_before(
    visitor: TestClient, connection: Connection
) -> None:
    with Session(connection, join_transaction_mode="create_savepoint") as session:
        old = User(display_name="Local user", target_language="pl", base_language="ru", level="A2")
        session.add(old)
        session.commit()
        old_id = old.id
    assert sign_up(visitor)["level"] == "A2"
    assert sign_up(visitor, BEN)["level"] is None
    with Session(connection) as session:
        assert session.scalar(select(User.id).where(User.email == "anna@example.com")) == old_id


def test_a_wrong_email_and_a_wrong_password_look_the_same(visitor: TestClient) -> None:
    sign_up(visitor)
    answers = [
        visitor.post("/api/auth/sign-in", json={"email": email, "password": "wrong password"})
        for email in ("anna@example.com", "nobody@example.com")
    ]
    assert [answer.status_code for answer in answers] == [401, 401]
    assert answers[0].json() == answers[1].json()


def test_guessing_is_stopped(visitor: TestClient, clock: Clock) -> None:
    sign_up(visitor)
    assert [sign_in(visitor, "wrong password") for _ in range(6)] == [401] * 5 + [429]
    # Even the right one waits.
    assert sign_in(visitor) == 429
    clock.now += timedelta(minutes=16)
    assert sign_in(visitor) == 200


def test_the_session_goes_on_quietly(visitor: TestClient, clock: Clock) -> None:
    sign_up(visitor)
    clock.now += timedelta(minutes=16)
    assert visitor.get("/api/me").status_code == 401
    assert visitor.post("/api/auth/refresh").status_code == 204
    assert visitor.get("/api/me").status_code == 200
    clock.now += timedelta(days=31)
    assert visitor.post("/api/auth/refresh").status_code == 401


def test_a_stolen_token_closes_the_session(visitor: TestClient, clock: Clock) -> None:
    sign_up(visitor)
    stolen = visitor.cookies["refresh"]
    assert visitor.post("/api/auth/refresh").status_code == 204
    fresh = visitor.cookies["refresh"]
    assert fresh != stolen

    def use(token: str) -> int:
        visitor.cookies.clear()
        response = visitor.post("/api/auth/refresh", headers={"Cookie": f"refresh={token}"})
        status: int = response.status_code
        return status

    # Another tab at the same moment is not a thief.
    assert use(stolen) == 204
    clock.now += timedelta(minutes=1)
    assert use(stolen) == 401
    assert use(fresh) == 401


def test_sign_out_ends_the_session_on_the_server(
    visitor: TestClient, connection: Connection
) -> None:
    sign_up(visitor)
    token = visitor.cookies["refresh"]
    assert visitor.post("/api/auth/sign-out").status_code == 204
    assert visitor.get("/api/me").status_code == 401
    refreshed = visitor.post("/api/auth/refresh", headers={"Cookie": f"refresh={token}"})
    assert refreshed.status_code == 401
    with Session(connection) as session:
        assert session.scalars(select(RefreshToken)).all() == []


def test_a_new_password_signs_other_devices_out(visitor: TestClient) -> None:
    sign_up(visitor)
    other = visitor.cookies["refresh"]
    change = {"current": "wrong password", "new": "battery staple"}
    assert visitor.post("/api/auth/password", json=change).status_code == 422
    change["current"] = ANNA["password"]
    assert visitor.post("/api/auth/password", json=change).status_code == 204
    assert visitor.get("/api/me").status_code == 200
    assert visitor.post("/api/auth/refresh").status_code == 204
    visitor.cookies.clear()
    refreshed = visitor.post("/api/auth/refresh", headers={"Cookie": f"refresh={other}"})
    assert refreshed.status_code == 401
    assert (sign_in(visitor), sign_in(visitor, "battery staple")) == (401, 200)


def test_users_do_not_see_each_other(visitor: TestClient, connection: Connection) -> None:
    sign_up(visitor)
    visitor.patch("/api/me", json=POLISH)
    first = visitor.get("/api/skills/pl.case.accusative").json()["exercises"][0]["id"]
    exercise = f"/api/exercises/{first}/attempts"
    visitor.post(exercise, json={"answer": "a"})
    visitor.put("/api/stories/pl.story.cafe/progress", json={"step": 3})
    visitor.post("/api/exams/pl.exam.b1/tests/first/parts/listening/start")
    draft = "/api/exams/pl.exam.b1/parts/writing"
    prompt = visitor.get(draft).json()["prompts"][0]["id"]
    visitor.put(f"{draft}/prompts/{prompt}/draft", json={"text": "Moje", "checked": []})

    sign_up(visitor, BEN)
    visitor.patch("/api/me", json=POLISH)
    states = {x["state"] for x in visitor.get("/api/skills/pl.case.accusative").json()["exercises"]}
    assert states == {"new"}
    assert visitor.get("/api/stories/pl.story.cafe").json()["step"] == 0
    assert not visitor.get("/api/exams/pl.exam.b1/tests/first").json()["is_started"]
    assert visitor.get(draft).json()["prompts"][0]["draft"] in (
        None,
        "",
        {"text": "", "checked": []},
    )

    # Deleting one account leaves the other alone.
    assert visitor.post("/api/auth/delete-account", json={"password": "wrong"}).status_code == 422
    sent = {"password": BEN["password"]}
    assert visitor.post("/api/auth/delete-account", json=sent).status_code == 204
    assert visitor.get("/api/me").status_code == 401
    assert sign_in(visitor) == 200
    with Session(connection) as session:
        assert len(session.scalars(select(Attempt)).all()) == 1


def test_another_site_cannot_change_anything(visitor: TestClient) -> None:
    sign_up(visitor)
    visitor.patch("/api/me", json=POLISH)
    change = {"level": "A1"}
    for origin, status in (("https://evil.example", 403), ("null", 403), ("http://localhost", 200)):
        response = visitor.patch("/api/me", json=change, headers={"Origin": origin})
        assert response.status_code == status, origin


def test_all_requests_get_the_same_key_when_none_is_set(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr("app.config.get_settings", lambda: Settings(jwt_secret=""))
    assert get_jwt_secret() == get_jwt_secret() != ""
