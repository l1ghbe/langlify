"""Things that routes ask for. FastAPI creates them and passes them in."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, cast

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import Settings, get_settings
from app.content import BaseLanguage
from app.db.models import User
from app.db.session import get_session

SettingsDep = Annotated[Settings, Depends(get_settings)]
# "function": the data is saved before the answer is sent. By default it would be saved after that,
# and the next request could come too early to see it.
SessionDep = Annotated[Session, Depends(get_session, scope="function")]


def get_now(settings: SettingsDep) -> datetime:
    return datetime.now(UTC) + timedelta(days=settings.dev_clock_offset_days)


def get_user(session: SessionDep) -> User:
    """The only place that knows who the user is. Sign-in will replace this function."""
    return session.scalars(select(User).limit(1)).one()


NowDep = Annotated[datetime, Depends(get_now)]
UserDep = Annotated[User, Depends(get_user)]


def get_base_language(user: UserDep) -> BaseLanguage:
    return cast(BaseLanguage, user.base_language)


BaseLanguageDep = Annotated[BaseLanguage, Depends(get_base_language)]
