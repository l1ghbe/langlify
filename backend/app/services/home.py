"""Use case: the home screen of the language that the user learns."""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models import Attempt, Exercise, ReviewCard, Section, Skill, User


@dataclass(frozen=True, slots=True)
class TopicProgress:
    skill: Skill
    total: int
    answered: int
    due: int

    @property
    def has_new(self) -> bool:
        return self.answered < self.total


@dataclass(frozen=True, slots=True)
class Home:
    sections: list[tuple[Section, list[TopicProgress]]]
    due: int
    # Where to go when nothing is due: the topic left in the middle, or the first new one.
    next_topic: TopicProgress | None
    next_is_started: bool


def read_home(session: Session, user: User, now: datetime) -> Home:
    # One row per exercise that has been answered, however many attempts there were.
    answered = (
        select(Attempt.exercise_id, func.max(Attempt.id).label("last_attempt"))
        .where(Attempt.user_id == user.id)
        .group_by(Attempt.exercise_id)
        .subquery()
    )
    rows = session.execute(
        select(
            Skill,
            func.count(Exercise.id),
            func.count(answered.c.exercise_id),
            func.count(ReviewCard.exercise_id),
            func.max(answered.c.last_attempt),
        )
        .outerjoin(Exercise, (Exercise.skill_code == Skill.code) & Exercise.is_active)
        .outerjoin(answered, answered.c.exercise_id == Exercise.id)
        .outerjoin(
            ReviewCard,
            (ReviewCard.exercise_id == Exercise.id)
            & (ReviewCard.user_id == user.id)
            & ReviewCard.learned_at.is_(None)
            & (ReviewCard.due_at <= now),
        )
        .where(Skill.language == user.target_language, Skill.section_code.is_not(None))
        .group_by(Skill.code)
        .order_by(Skill.position)
    ).all()
    topics = [TopicProgress(skill, total, done, due) for skill, total, done, due, _ in rows]
    last_attempts = {skill.code: last for skill, _, _, _, last in rows if last is not None}

    sections = session.scalars(
        select(Section).where(Section.language == user.target_language).order_by(Section.position)
    ).all()
    in_order = [
        (section, [topic for topic in topics if topic.skill.section_code == section.code])
        for section in sections
    ]

    unfinished = [topic for _, group in in_order for topic in group if topic.has_new]
    started = [topic for topic in unfinished if topic.answered]
    left_last = max(started, key=lambda topic: last_attempts[topic.skill.code], default=None)
    return Home(
        sections=in_order,
        due=sum(topic.due for topic in topics),
        next_topic=left_last or next(iter(unfinished), None),
        next_is_started=left_last is not None,
    )
