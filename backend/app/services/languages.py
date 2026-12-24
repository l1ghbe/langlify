"""Use case: which language the user learns."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models import LearnedLanguage, PausedLanguage, User


class UnknownLanguageError(Exception):
    pass


def list_languages(session: Session) -> list[LearnedLanguage]:
    return list(session.scalars(select(LearnedLanguage).order_by(LearnedLanguage.position)))


def read_language(session: Session, code: str) -> LearnedLanguage:
    language = session.get(LearnedLanguage, code)
    if language is None:
        raise UnknownLanguageError(code)
    return language


def learn_language(session: Session, user: User, code: str) -> None:
    """The level and the goal belong to a language, so they change together with it."""
    if code == user.target_language:
        return
    read_language(session, code)
    if user.target_language is not None:
        session.merge(
            PausedLanguage(
                user_id=user.id,
                language=user.target_language,
                level=user.level,
                exam=user.exam,
                exam_date=user.exam_date,
            )
        )
    paused = session.get(PausedLanguage, (user.id, code))
    user.target_language = code
    user.level = paused.level if paused else None
    user.exam = paused.exam if paused else None
    user.exam_date = paused.exam_date if paused else None
    if paused:
        session.delete(paused)
