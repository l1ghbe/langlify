"""Use case: the map of the language that the user learns, by section and by level."""

from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from typing import Literal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.content import Comparison, TensesPage, Word, WordPage
from app.db.models import (
    Attempt,
    Exam,
    Exercise,
    LearnedLanguage,
    Level,
    PausedLanguage,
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


# About one topic, or one repetition: ten minutes.
DAY_GOAL = 15
# So many names say what a repetition is about. More would be a list to read.
PLAN_TOPICS = 3


@dataclass(frozen=True, slots=True)
class LanguagePlan:
    """What to do today in one of the languages that the user learns."""

    language: str
    level: str | None
    # Different phrases answered today, however many attempts there were.
    done: int
    due: int
    # The topics with the most phrases to repeat.
    due_topics: list[str]
    next_part: PartProgress | None
    next_is_started: bool
    # The topic has parts of several levels, so its address names the level.
    next_has_parts: bool
    # Every topic of the level is done: a test or another level comes before a new topic.
    is_level_done: bool

    @property
    def is_enough(self) -> bool:
        return not self.due and self.done >= DAY_GOAL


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
    plan: list[LanguagePlan]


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


def _read_roadmap(
    session: Session, user: User, language: str, now: datetime
) -> tuple[list[PartProgress], dict[str, int]]:
    """Every part of a language in the order of its levels, and the last answer in each of them."""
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
        .where(Skill.language == language)
        .group_by(Skill.code, Topic.code, Level.position)
        .order_by(Level.position, Skill.position)
    ).all()
    roadmap = [PartProgress(skill, topic, *counts) for skill, topic, *counts, _ in rows]
    return roadmap, {skill.code: last for skill, *_, last in rows if last is not None}


def _next_part(
    roadmap: list[PartProgress], last_attempts: dict[str, int], level: str | None
) -> tuple[PartProgress | None, bool]:
    """The part left in the middle, or the next one in the roadmap. Has it been started?"""
    unfinished = [part for part in roadmap if part.has_new]
    # A user who starts from A2 is not sent back to A1, unless there is nothing else.
    codes = list(dict.fromkeys(part.skill.level for part in roadmap))
    from_level = codes[codes.index(level) :] if level in codes else codes
    ahead = [part for part in unfinished if part.skill.level in from_level] or unfinished
    started = [part for part in ahead if part.answered]
    left_last = max(started, key=lambda part: last_attempts[part.skill.code], default=None)
    return left_last or next(iter(ahead), None), left_last is not None


def _read_plan(
    session: Session,
    user: User,
    open_language: str,
    current: tuple[list[PartProgress], dict[str, int]],
    now: datetime,
    offset: timedelta,
) -> list[LanguagePlan]:
    """Today in the user's own calendar. The language that is open comes first."""
    paused = session.scalars(
        select(PausedLanguage)
        .join(LearnedLanguage, LearnedLanguage.code == PausedLanguage.language)
        .where(PausedLanguage.user_id == user.id)
        .order_by(LearnedLanguage.position)
    )
    learned = [
        (open_language, user.level, *current),
        *(
            (row.language, row.level, *_read_roadmap(session, user, row.language, now))
            for row in paused
        ),
    ]
    midnight = datetime.combine((now - offset).date(), time(), UTC) + offset
    done = dict(
        session.execute(
            select(Skill.language, func.count(Attempt.exercise_id.distinct()))
            .join(Exercise, Exercise.skill_code == Skill.code)
            .join(Attempt, Attempt.exercise_id == Exercise.id)
            .where(Attempt.user_id == user.id, Attempt.created_at >= midnight)
            .group_by(Skill.language)
        )
        .tuples()
        .all()
    )
    plans = []
    for language, level, roadmap, last_attempts in learned:
        # Somebody only had a look at this language.
        if not last_attempts:
            continue
        by_topic: Counter[str] = Counter()
        for part in roadmap:
            by_topic[part.topic.name] += part.due
        next_part, is_started = _next_part(roadmap, last_attempts, level)
        own = [part for part in roadmap if part.skill.level == level and part.total]
        plans.append(
            LanguagePlan(
                language=language,
                level=level,
                done=done.get(language, 0),
                due=by_topic.total(),
                due_topics=[name for name, due in by_topic.most_common(PLAN_TOPICS) if due],
                next_part=next_part,
                next_is_started=is_started,
                next_has_parts=next_part is not None
                and sum(part.topic is next_part.topic for part in roadmap) > 1,
                is_level_done=bool(own) and not any(part.has_new for part in own),
            )
        )
    return plans


def read_home(
    session: Session, user: User, language: str, now: datetime, offset: timedelta
) -> Home:
    """`language` is the one the user learns now."""
    roadmap, last_attempts = _read_roadmap(session, user, language, now)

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

    next_part, next_is_started = _next_part(roadmap, last_attempts, user.level)
    return Home(
        sections=[(section, by_section[section.code]) for section in sections],
        levels=list(levels),
        exams=list(exams),
        due=sum(part.due for part in roadmap),
        next_part=next_part,
        next_is_started=next_is_started,
        checkpoint=_checkpoint(session, user, list(levels), list(exams), roadmap),
        hook=_hook_of_the_day(session, roadmap, now.date()),
        plan=_read_plan(session, user, language, (roadmap, last_attempts), now, offset),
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
