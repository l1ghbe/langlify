"""Mistakes in the content that users have found."""

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.db.models import ContentReport, Exercise, User
from app.services.practice import NotFoundError


def report_mistake(session: Session, user: User, exercise_id: str, comment: str) -> None:
    """One report of a user for one exercise: a second one replaces the first."""
    if session.get(Exercise, exercise_id) is None:
        raise NotFoundError(exercise_id)
    session.execute(
        insert(ContentReport)
        .values(user_id=user.id, exercise_id=exercise_id, comment=comment)
        .on_conflict_do_update(
            constraint="uq_content_reports_user_exercise", set_={"comment": comment}
        )
    )


def list_reports(session: Session) -> list[ContentReport]:
    return list(session.scalars(select(ContentReport).order_by(ContentReport.created_at)))
