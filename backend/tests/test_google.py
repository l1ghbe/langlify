"""Signing in with Google. Google is played by this file, with real signatures and no network."""

import base64
import hashlib
import json
import time
from collections.abc import Callable
from datetime import timedelta
from typing import Any, cast
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Connection, func, select
from sqlalchemy.orm import Session

from app.db.models import OAuthAccount, User
from app.google import Google, get_google
from tests.conftest import Clock

APP_ID = "app.apps.googleusercontent.com"
APP_SECRET = "between the server and Google"  # noqa: S105
KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
STRANGER = rsa.generate_private_key(public_exponent=65537, key_size=2048)
ANNA = {
    "name": "Anna",
    "email": "anna@example.com",
    "password": "correct horse",
    "base_language": "ru",
}


class FakeGoogle:
    """Gives a code for a code_challenge and checks the verifier, as the real one does."""

    def __init__(self) -> None:
        self.claims: dict[str, Any] = {}
        self.key = KEY
        self.algorithm = "RS256"
        self.is_down = False
        self.asked: dict[str, str] = {}
        self.key_requests = 0

    def answer(self, request: httpx.Request) -> httpx.Response:
        if self.is_down:
            raise httpx.ConnectTimeout("no answer")
        if request.url.path == "/oauth2/v3/certs":
            self.key_requests += 1
            public = json.loads(jwt.algorithms.RSAAlgorithm.to_jwk(KEY.public_key()))
            return httpx.Response(200, json={"keys": [{**public, "kid": "one", "use": "sig"}]})
        sent = {name: values[0] for name, values in parse_qs(request.content.decode()).items()}
        digest = hashlib.sha256(sent["code_verifier"].encode()).digest()
        challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode()
        is_right = (
            sent["code"] == "good"
            and sent["client_secret"] == APP_SECRET
            and challenge == self.asked["code_challenge"]
            and sent["redirect_uri"] == self.asked["redirect_uri"]
        )
        if not is_right:
            return httpx.Response(400, json={"error": "invalid_grant"})
        now = int(time.time())
        claims = {
            "iss": "https://accounts.google.com",
            "aud": APP_ID,
            "sub": "1001",
            "email": "Anna@Example.com",
            "email_verified": True,
            "given_name": "Anna",
            "nonce": self.asked["nonce"],
            "iat": now,
            "exp": now + 3600,
            **self.claims,
        }
        key = self.key if self.algorithm == "RS256" else APP_ID
        token = jwt.encode(claims, key, algorithm=self.algorithm, headers={"kid": "one"})
        return httpx.Response(200, json={"id_token": token, "access_token": "not needed"})


@pytest.fixture
def google(visitor: TestClient) -> FakeGoogle:
    fake = FakeGoogle()
    http = httpx.Client(transport=httpx.MockTransport(fake.answer))
    real = Google(APP_ID, APP_SECRET, "http://localhost", http)
    cast(FastAPI, visitor.app).dependency_overrides[get_google] = lambda: real
    return fake


def leave(visitor: TestClient, google: FakeGoogle, query: str = "language=ru") -> dict[str, str]:
    response = visitor.get(f"/api/auth/google?{query}", follow_redirects=False)
    assert response.status_code == 303
    google.asked = {
        name: values[0]
        for name, values in parse_qs(urlsplit(response.headers["location"]).query).items()
    }
    return google.asked


def come_back(visitor: TestClient, **query: str) -> str:
    response = visitor.get("/api/auth/google/callback", params=query, follow_redirects=False)
    assert response.status_code == 303
    location: str = response.headers["location"]
    return location


def through(visitor: TestClient, google: FakeGoogle) -> str:
    asked = leave(visitor, google)
    return come_back(visitor, code="good", state=asked["state"])


def count(connection: Connection, table: type[User] | type[OAuthAccount]) -> int:
    with Session(connection) as session:
        return session.scalar(select(func.count()).select_from(table)) or 0


def test_without_keys_there_is_no_such_button(visitor: TestClient) -> None:
    cast(FastAPI, visitor.app).dependency_overrides[get_google] = lambda: None
    assert visitor.get("/api/app").json()["has_google"] is False
    assert visitor.get("/api/auth/google", follow_redirects=False).status_code == 404


def test_a_new_person_gets_an_account(visitor: TestClient, google: FakeGoogle) -> None:
    assert visitor.get("/api/app").json()["has_google"] is True
    asked = leave(visitor, google, "language=ru&to=/de/words/start")
    assert (asked["scope"], asked["response_type"]) == ("openid email profile", "code")
    assert (asked["client_id"], asked["code_challenge_method"]) == (APP_ID, "S256")
    assert asked["redirect_uri"] == "http://localhost/api/auth/google/callback"
    assert come_back(visitor, code="good", state=asked["state"]) == "/de/words/start"
    me = visitor.get("/api/me").json()
    assert (me["name"], me["email"], me["base_language"]) == ("Anna", "anna@example.com", "ru")
    assert me["has_password"] is False


def test_the_next_time_it_is_the_same_account_even_with_a_new_email(
    visitor: TestClient, google: FakeGoogle, connection: Connection
) -> None:
    through(visitor, google)
    users = count(connection, User)
    visitor.post("/api/auth/sign-out")
    assert visitor.get("/api/me").status_code == 401
    google.claims = {"email": "married@example.com"}
    assert through(visitor, google) == "/"
    assert visitor.get("/api/me").json()["email"] == "anna@example.com"
    assert count(connection, User) == users
    # The keys of Google are kept, not asked for every time.
    assert google.key_requests == 1


@pytest.mark.parametrize(
    "to", ["https://evil.example", "//evil.example", "/\\evil.example", "/api/me", "/a?b", "/a//b"]
)
def test_a_link_cannot_lead_to_another_site(
    visitor: TestClient, google: FakeGoogle, to: str
) -> None:
    response = visitor.get("/api/auth/google", params={"to": to}, follow_redirects=False)
    asked = parse_qs(urlsplit(response.headers["location"]).query)
    google.asked = {name: values[0] for name, values in asked.items()}
    assert come_back(visitor, code="good", state=google.asked["state"]) == "/"


def _other_state(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    return {"state": "stolen"}


def _no_cookie(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    visitor.cookies.clear()
    return {}


def _too_late(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    clock.now += timedelta(minutes=11)
    return {}


def _other_server(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    return {"iss": "https://evil.example"}


def _wrong_code(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    return {"code": "bad"}


def _down(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    google.is_down = True
    return {}


def _not_signed_by_google(visitor: TestClient, google: FakeGoogle, clock: Clock) -> dict[str, str]:
    google.key = STRANGER
    return {}


def _signed_with_a_public_word(
    visitor: TestClient, google: FakeGoogle, clock: Clock
) -> dict[str, str]:
    google.algorithm = "HS256"
    return {}


Break = Callable[[TestClient, FakeGoogle, Clock], dict[str, str]]


@pytest.mark.parametrize(
    "broken",
    [
        _other_state,
        _no_cookie,
        _too_late,
        _other_server,
        _wrong_code,
        _down,
        _not_signed_by_google,
        _signed_with_a_public_word,
    ],
)
def test_a_broken_answer_signs_nobody_in(
    visitor: TestClient, google: FakeGoogle, clock: Clock, broken: Break
) -> None:
    asked = leave(visitor, google)
    query = {"code": "good", "state": asked["state"], **broken(visitor, google, clock)}
    assert come_back(visitor, **query) == "/?google=failed"
    assert visitor.get("/api/me").status_code == 401


@pytest.mark.parametrize(
    "claims",
    [
        {"aud": "another.apps.googleusercontent.com"},
        {"iss": "https://evil.example"},
        {"nonce": "from another sign-in"},
        {"exp": 1},
    ],
)
def test_a_token_made_for_something_else_is_refused(
    visitor: TestClient, google: FakeGoogle, claims: dict[str, Any]
) -> None:
    google.claims = claims
    assert through(visitor, google) == "/?google=failed"
    assert visitor.get("/api/me").status_code == 401


def test_an_answer_works_once(visitor: TestClient, google: FakeGoogle) -> None:
    asked = leave(visitor, google)
    assert come_back(visitor, code="good", state=asked["state"]) == "/"
    visitor.post("/api/auth/sign-out")
    assert come_back(visitor, code="good", state=asked["state"]) == "/?google=failed"
    assert visitor.get("/api/me").status_code == 401


def test_cancelling_and_an_unconfirmed_email_are_explained(
    visitor: TestClient, google: FakeGoogle
) -> None:
    asked = leave(visitor, google)
    answer = come_back(visitor, error="access_denied", state=asked["state"])
    assert answer == "/?google=cancelled"
    google.claims = {"email_verified": False}
    assert through(visitor, google) == "/?google=unconfirmed"
    assert visitor.get("/api/me").status_code == 401


def test_an_old_account_is_joined_only_with_its_password(
    visitor: TestClient, google: FakeGoogle, connection: Connection
) -> None:
    visitor.post("/api/auth/sign-up", json=ANNA)
    visitor.post("/api/auth/sign-out")
    assert through(visitor, google) == "/?google=password"
    assert visitor.get("/api/me").status_code == 401
    wrong = visitor.post("/api/auth/google/join", json={"password": "a guess"})
    assert (wrong.status_code, wrong.json()["detail"]) == (401, "wrong_password")
    assert count(connection, OAuthAccount) == 0

    joined = visitor.post("/api/auth/google/join", json={"password": ANNA["password"]})
    assert joined.status_code == 200
    assert joined.json()["has_password"] is True
    visitor.post("/api/auth/sign-out")
    assert through(visitor, google) == "/"
    assert visitor.get("/api/me").json()["email"] == "anna@example.com"
    # The password still works too.
    sent = {"email": ANNA["email"], "password": ANNA["password"]}
    assert visitor.post("/api/auth/sign-in", json=sent).status_code == 200


def test_the_password_cannot_be_guessed_through_google(
    visitor: TestClient, google: FakeGoogle
) -> None:
    visitor.post("/api/auth/sign-up", json=ANNA)
    visitor.post("/api/auth/sign-out")
    through(visitor, google)
    for _ in range(5):
        answer = visitor.post("/api/auth/google/join", json={"password": "a guess"})
        assert answer.status_code == 401
    sent = {"password": ANNA["password"]}
    assert visitor.post("/api/auth/google/join", json=sent).status_code == 429


def test_joining_needs_an_answer_of_google(visitor: TestClient, google: FakeGoogle) -> None:
    visitor.post("/api/auth/sign-up", json=ANNA)
    sent = {"password": ANNA["password"]}
    assert visitor.post("/api/auth/google/join", json=sent).status_code == 409
    # The cookie of a sign-in that has only started is not an answer.
    leave(visitor, google)
    assert visitor.post("/api/auth/google/join", json=sent).status_code == 409


def test_an_account_without_a_password_cannot_be_opened_with_one(
    visitor: TestClient, google: FakeGoogle, connection: Connection
) -> None:
    through(visitor, google)
    for password in ("", "anything"):
        sent = {"current": password, "new": "long enough"}
        assert visitor.post("/api/auth/password", json=sent).status_code == 422
        sent = {"email": "anna@example.com", "password": password}
        assert visitor.post("/api/auth/sign-in", json=sent).status_code == 401

    delete = "/api/auth/delete-account"
    assert visitor.post(delete, json={}).status_code == 422
    assert visitor.post(delete, json={"email": "ben@example.com"}).status_code == 422
    assert visitor.post(delete, json={"email": " Anna@example.com"}).status_code == 204
    assert count(connection, OAuthAccount) == 0
