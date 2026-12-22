"""Database connection."""

from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session

from app.config import get_settings


@lru_cache
def get_engine() -> Engine:
    return create_engine(get_settings().database_url, pool_size=5, pool_pre_ping=True)


def get_session() -> Iterator[Session]:
    """One session per request. Saved only if the request finished without an error."""
    with Session(get_engine()) as session, session.begin():
        yield session
