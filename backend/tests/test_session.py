from collections.abc import Iterator

from fastapi import FastAPI
from fastapi.testclient import TestClient
from starlette.types import Message, Receive, Scope, Send

from app.api.deps import SessionDep
from app.db.session import get_session


def test_data_is_saved_before_the_answer_is_sent() -> None:
    """Otherwise the next request may come before the data: a new user is not found, for example."""
    events: list[str] = []
    app = FastAPI()

    def session() -> Iterator[None]:
        yield None
        events.append("saved")

    @app.post("/")
    def save(session: SessionDep) -> None: ...

    async def watched(scope: Scope, receive: Receive, send: Send) -> None:
        async def watched_send(message: Message) -> None:
            if message["type"] == "http.response.start":
                events.append("answered")
            await send(message)

        await app(scope, receive, watched_send)

    app.dependency_overrides[get_session] = session
    assert TestClient(watched).post("/").status_code == 200
    assert events == ["saved", "answered"]
