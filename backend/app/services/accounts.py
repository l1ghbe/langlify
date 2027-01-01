"""Use case: accounts and open sessions."""

from dataclasses import dataclass
from datetime import datetime, timedelta
from uuid import UUID, uuid4

from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.content import BaseLanguage
from app.db.models import FailedSignIn, OAuthAccount, RefreshToken, User
from app.google import GoogleIdentity
from app.security import hash_password, hash_token, is_password_right, new_refresh_token

REFRESH_LIFETIME = timedelta(days=30)
# Two tabs may refresh at the same moment with the same token. Later it means that it was stolen.
REUSE_ALLOWED = timedelta(seconds=10)
FAILURES_ALLOWED = 5
FAILURES_WINDOW = timedelta(minutes=15)


class EmailTakenError(Exception):
    pass


class WrongPasswordError(Exception):
    pass


class TooManyFailuresError(Exception):
    pass


class UnconfirmedEmailError(Exception):
    """Google does not promise that the address belongs to this person."""


class PasswordNeededError(Exception):
    """The email already has an account here. Its password proves that it is the same person."""


GOOGLE = "google"


@dataclass(frozen=True, slots=True)
class OpenSession:
    user: User
    session_id: UUID
    refresh_token: str


def _issue(session: Session, user: User, session_id: UUID, now: datetime) -> OpenSession:
    token = new_refresh_token()
    session.add(
        RefreshToken(
            token_hash=hash_token(token),
            session_id=session_id,
            user_id=user.id,
            expires_at=now + REFRESH_LIFETIME,
            used_at=None,
        )
    )
    return OpenSession(user, session_id, token)


def _new_user(
    session: Session,
    name: str,
    email: str,
    password_hash: str | None,
    language: BaseLanguage,
    now: datetime,
) -> User:
    # Progress made before accounts belongs to a user without an email. The first account takes it.
    user = session.scalar(select(User).where(User.email.is_(None)).limit(1).with_for_update())
    if user is None:
        user = User(target_language=None, ui_language=None, level=None, exam=None, exam_date=None)
    try:
        with session.begin_nested():
            user.display_name = name
            user.email = email
            user.password_hash = password_hash
            user.base_language = language
            user.ui_language = None
            user.created_at = now
            session.add(user)
            session.flush()
    except IntegrityError as error:
        raise EmailTakenError from error
    return user


def sign_up(
    session: Session, name: str, email: str, password: str, language: BaseLanguage, now: datetime
) -> OpenSession:
    user = _new_user(session, name, email, hash_password(password), language, now)
    return _issue(session, user, uuid4(), now)


def _join_google(session: Session, user: User, subject: str, now: datetime) -> None:
    """The first Google account stays. A second one for the same user is refused."""
    try:
        with session.begin_nested():
            session.add(
                OAuthAccount(provider=GOOGLE, subject=subject, user_id=user.id, created_at=now)
            )
            session.flush()
    except IntegrityError as error:
        raise EmailTakenError from error


def sign_in_with_google(
    session: Session, identity: GoogleIdentity, language: BaseLanguage, now: datetime
) -> OpenSession:
    joined = session.get(OAuthAccount, (GOOGLE, identity.subject))
    if joined:
        return _issue(session, session.get_one(User, joined.user_id), uuid4(), now)
    if not identity.is_email_verified:
        raise UnconfirmedEmailError
    same_email = session.scalar(select(User).where(User.email == identity.email))
    if same_email is not None:
        # Nobody has checked the email of that account. Without the password somebody could make
        # an account with a stranger's email and wait until the stranger comes through Google.
        raise PasswordNeededError if same_email.password_hash else EmailTakenError
    with session.begin_nested():
        user = _new_user(session, identity.name, identity.email, None, language, now)
        _join_google(session, user, identity.subject, now)
    return _issue(session, user, uuid4(), now)


def join_google(
    session: Session, email: str, subject: str, password: str, now: datetime
) -> OpenSession:
    """The password is asked for once. After that Google is enough."""
    opened = sign_in(session, email, password, now)
    _join_google(session, opened.user, subject, now)
    return opened


def sign_in(session: Session, email: str, password: str, now: datetime) -> OpenSession:
    since = now - FAILURES_WINDOW
    failures = session.scalar(
        select(func.count())
        .select_from(FailedSignIn)
        .where(FailedSignIn.email == email, FailedSignIn.created_at > since)
    )
    if (failures or 0) >= FAILURES_ALLOWED:
        raise TooManyFailuresError
    user = session.scalar(select(User).where(User.email == email))
    if not is_password_right(password, user.password_hash if user else None) or user is None:
        session.execute(delete(FailedSignIn).where(FailedSignIn.created_at <= since))
        session.add(FailedSignIn(email=email, created_at=now))
        raise WrongPasswordError
    session.execute(delete(FailedSignIn).where(FailedSignIn.email == email))
    session.execute(
        delete(RefreshToken).where(RefreshToken.user_id == user.id, RefreshToken.expires_at <= now)
    )
    return _issue(session, user, uuid4(), now)


def refresh(session: Session, token: str, now: datetime) -> OpenSession | None:
    """A new token for an old one. None: this session is over."""
    row = session.scalar(
        select(RefreshToken).where(RefreshToken.token_hash == hash_token(token)).with_for_update()
    )
    if row is None or row.expires_at <= now:
        return None
    if row.used_at is not None and now - row.used_at > REUSE_ALLOWED:
        # Somebody has a copy. It is not known who, so everybody in this session signs in again.
        close_session(session, row.session_id)
        return None
    row.used_at = row.used_at or now
    user = session.get_one(User, row.user_id)
    return _issue(session, user, row.session_id, now)


def close_session(session: Session, session_id: UUID) -> None:
    session.execute(delete(RefreshToken).where(RefreshToken.session_id == session_id))


def close_session_of(session: Session, token: str) -> None:
    session_id = session.scalar(
        select(RefreshToken.session_id).where(RefreshToken.token_hash == hash_token(token))
    )
    if session_id:
        close_session(session, session_id)


def change_password(session: Session, user: User, current: str, new: str) -> None:
    """Every open session ends: whoever knew the old password is out."""
    if not is_password_right(current, user.password_hash):
        raise WrongPasswordError
    user.password_hash = hash_password(new)
    session.execute(delete(RefreshToken).where(RefreshToken.user_id == user.id))


def open_session(session: Session, user: User, now: datetime) -> OpenSession:
    return _issue(session, user, uuid4(), now)


def delete_account(session: Session, user: User, password: str, email: str) -> None:
    """The progress goes with it: every personal row belongs to the user. Whoever has no password
    types their email: nothing is deleted by one wrong press."""
    if user.password_hash is None:
        is_sure = email == user.email
    else:
        is_sure = is_password_right(password, user.password_hash)
    if not is_sure:
        raise WrongPasswordError
    session.delete(user)
