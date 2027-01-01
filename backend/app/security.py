"""Passwords and tokens. No database and no HTTP here."""

import hashlib
import secrets
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from threading import BoundedSemaphore
from typing import Any
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

ACCESS_LIFETIME = timedelta(minutes=15)
_ALGORITHM = "HS256"

# Argon2id with the memory that OWASP recommends. It is slow and heavy on purpose, so only a few
# run at once: the container has little memory.
_hasher = PasswordHasher(time_cost=2, memory_cost=19_456, parallelism=1)
_turns = BoundedSemaphore(4)


def hash_password(password: str) -> str:
    with _turns:
        return _hasher.hash(password)


@lru_cache
def _hash_of_nobody() -> str:
    return hash_password(secrets.token_urlsafe())


def is_password_right(password: str, password_hash: str | None) -> bool:
    """Without a hash it takes the same time, so nobody can measure which emails exist."""
    expected = password_hash or _hash_of_nobody()
    with _turns:
        try:
            _hasher.verify(expected, password)
        except (VerificationError, InvalidHashError):
            return False
    return password_hash is not None


def new_refresh_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> str:
    """The token is random and long, so a fast hash is enough. A password needs a slow one."""
    return hashlib.sha256(token.encode()).hexdigest()


def new_access_token(user_id: UUID, session_id: UUID, now: datetime, secret: str) -> str:
    claims = {"sub": str(user_id), "sid": str(session_id), "exp": now + ACCESS_LIFETIME}
    return jwt.encode(claims, secret, algorithm=_ALGORITHM)


def read_access_token(token: str, now: datetime, secret: str) -> tuple[UUID, UUID] | None:
    """The user and the session, or None if the token is wrong or old."""
    try:
        claims = jwt.decode(
            token,
            secret,
            algorithms=[_ALGORITHM],
            # The clock of the app can be moved in development, so the time is checked below.
            options={"require": ["sub", "sid", "exp"], "verify_exp": False},
        )
        if datetime.fromtimestamp(claims["exp"], UTC) <= now:
            return None
        return UUID(claims["sub"]), UUID(claims["sid"])
    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None


def seal(purpose: str, data: dict[str, str], now: datetime, life: timedelta, secret: str) -> str:
    """Signed data for a cookie. The browser keeps it and cannot change it."""
    return jwt.encode({"for": purpose, "data": data, "exp": now + life}, secret, _ALGORITHM)


def unseal(purpose: str, token: str, now: datetime, secret: str) -> dict[str, Any] | None:
    """None: changed, old or sealed for something else."""
    try:
        claims = jwt.decode(
            token,
            secret,
            algorithms=[_ALGORITHM],
            options={"require": ["for", "data", "exp"], "verify_exp": False},
        )
        if claims["for"] != purpose or datetime.fromtimestamp(claims["exp"], UTC) <= now:
            return None
        return dict(claims["data"])
    except (jwt.InvalidTokenError, ValueError, TypeError):
        return None
