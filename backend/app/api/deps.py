"""Things that routes ask for. FastAPI creates them and passes them in."""

from datetime import UTC, datetime, timedelta
from typing import Annotated, cast

from fastapi import Cookie, Depends, HTTPException
from sqlalchemy.orm import Session

from app.config import Settings, get_jwt_secret, get_settings
from app.content import BaseLanguage
from app.db.models import User
from app.db.session import get_session
from app.security import read_access_token

ACCESS_COOKIE = "access"

SettingsDep = Annotated[Settings, Depends(get_settings)]
# "function": the data is saved before the answer is sent. By default it would be saved after that,
# and the next request could come too early to see it.
SessionDep = Annotated[Session, Depends(get_session, scope="function")]


def get_now(settings: SettingsDep) -> datetime:
    return datetime.now(UTC) + timedelta(days=settings.dev_clock_offset_days)


NowDep = Annotated[datetime, Depends(get_now)]
SecretDep = Annotated[str, Depends(get_jwt_secret)]


def get_user(
    session: SessionDep,
    now: NowDep,
    secret: SecretDep,
    token: Annotated[str | None, Cookie(alias=ACCESS_COOKIE)] = None,
) -> User:
    """The only place that knows who the user is."""
    read = read_access_token(token, now, secret) if token else None
    user = session.get(User, read[0]) if read else None
    if user is None:
        raise HTTPException(status_code=401, detail="signed_out")
    return user


UserDep = Annotated[User, Depends(get_user)]


def get_base_language(user: UserDep) -> BaseLanguage:
    return cast(BaseLanguage, user.base_language)


BaseLanguageDep = Annotated[BaseLanguage, Depends(get_base_language)]
