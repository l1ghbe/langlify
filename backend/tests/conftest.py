"""Tests use a real PostgreSQL. Every test runs in a transaction that is rolled back."""

import os
from collections.abc import Iterator
from datetime import UTC, datetime
from typing import cast

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Connection
from sqlalchemy.orm import Session

os.environ["DATABASE_URL"] = os.environ.get(
    "TEST_DATABASE_URL", "postgresql+psycopg://app:app@localhost:5432/app_test"
)

from app.api.deps import SessionDep, get_now, get_user
from app.config import REPO_ROOT
from app.content import load_content, read_content
from app.db.models import User
from app.db.session import get_engine, get_session
from app.main import create_app


class Clock:
    now = datetime(2027, 1, 1, 12, tzinfo=UTC)


@pytest.fixture(scope="session")
def migrated() -> None:
    command.upgrade(Config(REPO_ROOT / "backend" / "alembic.ini"), "head")


@pytest.fixture
def connection(migrated: None) -> Iterator[Connection]:
    with get_engine().connect() as connection:
        transaction = connection.begin()
        yield connection
        transaction.rollback()


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def visitor(connection: Connection, clock: Clock) -> Iterator[TestClient]:
    """Somebody who has not signed in. The cookies work as in a browser."""

    def session_in_transaction() -> Iterator[Session]:
        with Session(connection, join_transaction_mode="create_savepoint") as session:
            yield session
            session.commit()

    with Session(connection, join_transaction_mode="create_savepoint") as session:
        load_content(session, read_content(REPO_ROOT / "content"))
        session.commit()

    app = create_app()
    app.dependency_overrides[get_session] = session_in_transaction
    app.dependency_overrides[get_now] = lambda: clock.now
    with TestClient(app, base_url="http://localhost") as test_client:
        yield test_client


@pytest.fixture
def client(visitor: TestClient, connection: Connection) -> TestClient:
    """A signed-in user, without the tokens: they are tested in test_accounts.py."""
    with Session(connection, join_transaction_mode="create_savepoint") as session:
        user = User(
            display_name="Test",
            email="test@example.com",
            target_language="pl",
            base_language="ru",
        )
        session.add(user)
        session.commit()
        user_id = user.id

    def signed_in(session: SessionDep) -> User:
        return session.get_one(User, user_id)

    app = cast(FastAPI, visitor.app)
    app.dependency_overrides[get_user] = signed_in
    return visitor
