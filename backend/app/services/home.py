"""Use case: the map of the language that the user learns, by section and by level."""

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.content import Comparison, TensesPage, Word, WordPage
from app.db.models import (
    Attempt,
    Exam,
    Exercise,
    Level,
    ReviewCard,
    Rule,
    Section,
    Skill,
    Topic,
    User,
)
from app.services.levels import is_passed, read_level
from app.services.practice import NotFoundError


@dataclass(frozen=True, slots=True)
class PartProgress:
    skill: Skill
    topic: Topic
    total: int
    answered: int
    due: int
    # Optional phrases: a topic is finished without them.
    more: int
    more_answered: int

    @property
    def has_new(self) -> bool:
        return self.answered < self.total


# test: time to take the test of the level; again: it was taken, and something is missing;
# exam: this level has a mock exam instead; next: the test is passed, a new level waits.
CheckpointKind = Literal["test", "again", "exam", "next"]


@dataclass(frozen=True, slots=True)
class Checkpoint:
    """All topics of the user's level are done. What now?"""

    kind: CheckpointKind
    # The level to check, or the new one.
    level: str


@dataclass(frozen=True, slots=True)
class Home:
    sections: list[tuple[Section, list[tuple[Topic, list[PartProgress]]]]]
    levels: list[Level]
    exams: list[Exam]
    due: int
    # Where to go when nothing is due: the part left in the middle, or the next one in the roadmap.
    next_part: PartProgress | None
    next_is_started: bool
    checkpoint: Checkpoint | None
    # A word from a topic that has been started, tied to a word of another language.
    hook: tuple[PartProgress, Word] | None


def _hook_of_the_day(
    session: Session, roadmap: list[PartProgress], day: date
) -> tuple[PartProgress, Word] | None:
    """Another word every day. It has been met already, so it helps to remember."""
    met = {part.skill.code: part for part in roadmap if part.answered}
    rows = session.scalars(select(Rule).where(Rule.skill_code.in_(met)).order_by(Rule.skill_code))
    hooks = [
        (met[row.skill_code], word)
        for row in rows
        if row.payload["kind"] == "words"
        for word in WordPage.model_validate(row.payload).words
        if word.hook
    ]
    return hooks[day.toordinal() % len(hooks)] if hooks else None


def _checkpoint(
    session: Session,
    user: User,
    levels: list[Level],
    exams: list[Exam],
    roadmap: list[PartProgress],
) -> Checkpoint | None:
    parts = [part for part in roadmap if part.skill.level == user.level and part.total]
    level = next((level for level in levels if level.code == user.level), None)
    if level is None or not parts or any(part.has_new for part in parts):
        return None
    if level.page is not None:
        _, page, latest = read_level(session, user, level.code)
        if page.areas and (latest is None or not is_passed(page, latest)):
            return Checkpoint("again" if latest else "test", level.code)
        if not page.areas and any(
            exam.level == level.code and exam.page["tests"] for exam in exams
        ):
            return Checkpoint("exam", level.code)
    following = levels[levels.index(level) + 1 :]
    return Checkpoint("next", following[0].code) if following else None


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
            func.count(Exercise.id).filter(~Exercise.is_extra),
            func.count(answered.c.exercise_id).filter(~Exercise.is_extra),
            func.count(ReviewCard.exercise_id),
            func.count(Exercise.id).filter(Exercise.is_extra),
            func.count(answered.c.exercise_id).filter(Exercise.is_extra),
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
        PartProgress(skill, topic, *counts) for skill, topic, *counts, _ in rows
    ]
    last_attempts = {skill.code: last for skill, *_, last in rows if last is not None}

    by_topic: defaultdict[str, list[PartProgress]] = defaultdict(list)
    for part in roadmap:
        by_topic[part.topic.code].append(part)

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
    # A user who starts from A2 is not sent back to A1, unless there is nothing else.
    codes = [level.code for level in levels]
    from_level = codes[codes.index(user.level) :] if user.level in codes else codes
    ahead = [part for part in unfinished if part.skill.level in from_level] or unfinished
    started = [part for part in ahead if part.answered]
    left_last = max(started, key=lambda part: last_attempts[part.skill.code], default=None)
    return Home(
        sections=[(section, by_section[section.code]) for section in sections],
        levels=list(levels),
        exams=list(exams),
        due=sum(part.due for part in roadmap),
        next_part=left_last or next(iter(ahead), None),
        next_is_started=left_last is not None,
        checkpoint=_checkpoint(session, user, list(levels), list(exams), roadmap),
        hook=_hook_of_the_day(session, roadmap, now.date()),
    )


def read_comparison(session: Session, user: User, code: str) -> Comparison:
    section = session.get(Section, code)
    if section is None or section.language != user.target_language or section.comparison is None:
        raise NotFoundError(code)
    return Comparison.model_validate(section.comparison)


def read_tenses(session: Session, user: User, code: str) -> TensesPage:
    section = session.get(Section, code)
    if section is None or section.language != user.target_language or section.tenses is None:
        raise NotFoundError(code)
    return TensesPage.model_validate(section.tenses)


def is_level(session: Session, user: User, code: str) -> bool:
    return session.get(Level, (user.target_language, code)) is not None


# About one topic, or one repetition: ten minutes.
DAY_GOAL = 15


@dataclass(slots=True)
class PlanDay:
    """A day in the language that is being learned: what was done on it and what comes back."""

    date: date
    # Different phrases, however many attempts there were.
    done: int = 0
    done_topics: list[str] = field(default_factory=list)
    due: int = 0
    # How many of them had a mistake the last time.
    mistakes: int = 0
    due_topics: list[str] = field(default_factory=list)


def read_plan(session: Session, user: User, now: datetime, offset: timedelta) -> list[PlanDay]:
    """Yesterday, today and five days ahead in the user's own calendar."""
    today = (now - offset).date()
    days = {
        day: PlanDay(day) for day in (today + timedelta(days=number) for number in range(-1, 6))
    }
    answered = func.date(func.timezone("UTC", Attempt.created_at) - offset)
    phrases = func.count(Attempt.exercise_id.distinct())
    for day, topic, count in session.execute(
        select(answered, Topic.name, phrases)
        .join(Exercise, Exercise.id == Attempt.exercise_id)
        .join(Skill, Skill.code == Exercise.skill_code)
        .join(Topic, Topic.code == Skill.topic_code)
        .where(
            Attempt.user_id == user.id,
            Skill.language == user.target_language,
            answered.in_(days),
        )
        .group_by(answered, Topic.code)
        # The topic with the most phrases says best what the day was about.
        .order_by(answered, phrases.desc(), Topic.code)
    ):
        days[day].done += count
        days[day].done_topics.append(topic)
    # What is late is waiting today.
    returns = func.greatest(func.date(func.timezone("UTC", ReviewCard.due_at) - offset), today)
    for day, topic, count, mistakes in session.execute(
        select(returns, Topic.name, func.count(), func.count().filter(ReviewCard.stage == 0))
        .join(Exercise, Exercise.id == ReviewCard.exercise_id)
        .join(Skill, Skill.code == Exercise.skill_code)
        .join(Topic, Topic.code == Skill.topic_code)
        .where(
            ReviewCard.user_id == user.id,
            ReviewCard.learned_at.is_(None),
            Exercise.is_active,
            Skill.language == user.target_language,
            returns.in_(days),
        )
        .group_by(returns, Topic.code)
        .order_by(returns, func.count().desc(), Topic.code)
    ):
        days[day].due += count
        days[day].mistakes += mistakes
        days[day].due_topics.append(topic)
    return list(days.values())
