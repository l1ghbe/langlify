import pytest
from fastapi import Request
from fastapi.testclient import TestClient

from app.config import Settings
from app.limits import LARGEST_BODY, NEW_ACCOUNTS, Limit, Limiter, address_of, limits_of


class Time:
    now = 1000.0


def test_an_address_waits_and_then_goes_on() -> None:
    time = Time()
    limiter = Limiter(lambda: time.now)
    limits = [Limit("test", 2, 60)]
    assert [limiter.wait("1.1.1.1", limits) for _ in range(2)] == [None, None]
    wait = limiter.wait("1.1.1.1", limits)
    assert wait is not None
    assert 0 < wait <= 60
    # Nobody else waits because of it.
    assert limiter.wait("2.2.2.2", limits) is None
    time.now += wait
    assert limiter.wait("1.1.1.1", limits) is None


def test_passwords_and_new_accounts_have_their_own_limits() -> None:
    def names(method: str, path: str) -> list[str]:
        return [limit.name for limit in limits_of(method, path)]

    assert names("GET", "/api/home") == ["everything"]
    assert names("POST", "/api/auth/refresh") == ["everything"]
    assert names("POST", "/api/auth/sign-in") == ["everything", "passwords"]
    assert names("POST", "/api/auth/sign-up") == ["everything", "passwords", "new accounts"]


@pytest.mark.parametrize(
    ("header", "is_behind_proxy", "address"),
    [
        (None, True, "9.9.9.9"),
        ("1.1.1.1", False, "9.9.9.9"),
        ("1.1.1.1", True, "1.1.1.1"),
        # The visitor wrote the first one, the proxy added the last one.
        ("8.8.8.8, 1.1.1.1", True, "1.1.1.1"),
        ("nonsense", True, "unknown"),
        ("2001:db8:1:2:aaaa::1", True, "2001:db8:1:2::"),
        ("2001:db8:1:2:bbbb::7", True, "2001:db8:1:2::"),
    ],
)
def test_a_visitor_cannot_pretend_to_be_somebody_else(
    header: str | None, is_behind_proxy: bool, address: str
) -> None:
    headers = [(b"x-forwarded-for", header.encode())] if header else []
    request = Request({"type": "http", "headers": headers, "client": ("9.9.9.9", 1)})
    assert address_of(request, is_behind_proxy) == address


def test_accounts_cannot_be_made_without_end(visitor: TestClient) -> None:
    def create() -> int:
        status: int = visitor.post("/api/auth/sign-up", json={}).status_code
        return status

    assert {create() for _ in range(NEW_ACCOUNTS.allowed)} == {422}
    response = visitor.post("/api/auth/sign-up", json={})
    assert (response.status_code, response.json()["detail"]) == (429, "too_many_requests")
    assert int(response.headers["retry-after"]) > 0
    # The rest of the app still answers.
    assert visitor.get("/api/app").status_code == 200


def test_a_huge_body_is_not_read(visitor: TestClient) -> None:
    sent = "x" * (LARGEST_BODY + 1)
    assert visitor.post("/api/auth/sign-in", content=sent).status_code == 413
    pieces = visitor.post("/api/auth/sign-in", content=iter([b"x"]))
    assert pieces.status_code == 413


@pytest.mark.parametrize("start", ["postgres://", "postgresql://", "postgresql+psycopg://"])
def test_any_form_of_the_database_address_works(start: str) -> None:
    settings = Settings(database_url=f"{start}app:app@db/app?sslmode=require")
    assert settings.database_url == "postgresql+psycopg://app:app@db/app?sslmode=require"
