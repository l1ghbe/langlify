"""Use case: guessing a pattern that opens many words of a new language at once."""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content import Key
from app.db.models import FoundKey, LanguageKey, User
from app.services.practice import NotFoundError


def list_keys(session: Session, user: User) -> list[tuple[Key, bool]]:
    """Keys depend on both languages: the one that is learned and the one the user knows."""
    rows = session.execute(
        select(LanguageKey, FoundKey)
        .outerjoin(FoundKey, (FoundKey.key == LanguageKey.code) & (FoundKey.user_id == user.id))
        .where(
            LanguageKey.language == user.target_language,
            LanguageKey.known == user.base_language,
        )
        .order_by(LanguageKey.position)
    )
    return [(Key.model_validate(key.payload), found is not None) for key, found in rows]


def find_key(session: Session, user: User, code: str, now: datetime) -> Key:
    """A key is found after any guess: the rule is shown, and a wrong guess costs nothing."""
    row = session.get(LanguageKey, code)
    if row is None or row.language != user.target_language or row.known != user.base_language:
        raise NotFoundError(code)
    if session.get(FoundKey, (user.id, code)) is None:
        session.add(FoundKey(user_id=user.id, key=code, found_at=now))
    return Key.model_validate(row.payload)
