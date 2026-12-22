"""Use case: the map of the language that the user learns, by section and by level."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.content import Comparison
from app.db.models import Attempt, Exam, Exercise, Level, ReviewCard, Section, Skill, Topic, User
from app.services.practice import NotFoundError


@dataclass(frozen=True, slots=True)
class PartProgress:
    skill: Skill
    topic: Topic
    total: int
    answered: int
    due: int

    @property
    def has_new(self) -> bool:
        return self.answered < self.total


@dataclass(frozen=True, slots=True)
class Home:
    # The same parts twice: grouped by section and topic, and in the order of the roadmap.
    sections: list[tuple[Section, list[tuple[Topic, list[PartProgress]]]]]
    levels: list[tuple[Level, list[PartProgress]]]
    exams: list[Exam]
    due: int
    # Where to go when nothing is due: the part left in the middle, or the next one in the roadmap.
    next_part: PartProgress | None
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
            Topic,
            func.count(Exercise.id),
            func.count(answered.c.exercise_id),
            func.count(ReviewCard.exercise_id),
            func.max(answered.c.last_attempt),
        )
        .join(Topic, Topic.code == Skill.topic_code)
        .join(Level, (Level.language == Skill.language) & (Level.code == Skill.level))
        .outerjoin(Exercise, (Exercise.skill_code == Skill.code) & Exercise.is_active)
        .outerjoin(answered, answered.c.exercise_id == Exercise.id)
        .outerjoin(
            ReviewCard,
            (ReviewCard.exercise_id == Exercise.id)
            & (ReviewCard.user_id == user.id)
            & ReviewCard.learned_at.is_(None)
            & (ReviewCard.due_at <= now),
        )
        .where(Skill.language == user.target_language)
        .group_by(Skill.code, Topic.code, Level.position)
        .order_by(Level.position, Skill.position)
    ).all()
    roadmap = [
        PartProgress(skill, topic, total, done, due) for skill, topic, total, done, due, _ in rows
    ]
    last_attempts = {skill.code: last for skill, _, _, _, _, last in rows if last is not None}

    by_topic: defaultdict[str, list[PartProgress]] = defaultdict(list)
    by_level: defaultdict[str, list[PartProgress]] = defaultdict(list)
    for part in roadmap:
        by_topic[part.topic.code].append(part)
        by_level[part.skill.level].append(part)

    by_section: defaultdict[str, list[tuple[Topic, list[PartProgress]]]] = defaultdict(list)
    for parts in sorted(by_topic.values(), key=lambda parts: parts[0].topic.position):
        by_section[parts[0].topic.section_code].append((parts[0].topic, parts))

    sections = session.scalars(
        select(Section).where(Section.language == user.target_language).order_by(Section.position)
    ).all()
    levels = session.scalars(
        select(Level).where(Level.language == user.target_language).order_by(Level.position)
    ).all()

    exams = session.scalars(
        select(Exam).where(Exam.language == user.target_language).order_by(Exam.position)
    ).all()

    unfinished = [part for part in roadmap if part.has_new]
    started = [part for part in unfinished if part.answered]
    left_last = max(started, key=lambda part: last_attempts[part.skill.code], default=None)
    # A user who starts from A2 is not sent back to A1, unless there is nothing else.
    codes = [level.code for level in levels]
    from_level = codes[codes.index(user.level) :] if user.level in codes else codes
    ahead = [part for part in unfinished if part.skill.level in from_level]
    return Home(
        sections=[(section, by_section[section.code]) for section in sections],
        levels=[(level, by_level[level.code]) for level in levels],
        exams=list(exams),
        due=sum(part.due for part in roadmap),
        next_part=left_last or next(iter(ahead or unfinished), None),
        next_is_started=left_last is not None,
    )


def read_comparison(session: Session, user: User, code: str) -> Comparison:
    section = session.get(Section, code)
    if section is None or section.language != user.target_language or section.comparison is None:
        raise NotFoundError(code)
    return Comparison.model_validate(section.comparison)


def is_level(session: Session, user: User, code: str) -> bool:
    return session.get(Level, (user.target_language, code)) is not None


def count_answers(
    session: Session, user: User, now: datetime, offset: timedelta
) -> list[tuple[date, int]]:
    """The last seven days of the user's own calendar, today last. Empty days are there too."""
    today = (now - offset).date()
    first = today - timedelta(days=6)
    day = func.date(func.timezone("UTC", Attempt.created_at) - offset)
    rows = session.execute(
        select(day, func.count()).where(Attempt.user_id == user.id, day >= first).group_by(day)
    ).all()
    counts: dict[date, int] = {item: answers for item, answers in rows}
    days = [first + timedelta(days=number) for number in range(7)]
    return [(item, counts.get(item, 0)) for item in days]
