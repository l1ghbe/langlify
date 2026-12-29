"""Use cases: which exercises to show, and what happens after an answer."""

from collections import Counter
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

from sqlalchemy import select
from sqlalchemy.dialects.postgresql import distinct_on
from sqlalchemy.orm import Session

from app.content import ChoiceExercise, SentenceExercise, read_exercise
from app.db.models import Attempt, Exercise, ReviewCard, Rule, Skill, Topic, User
from app.domain.answers import Verdict, check_answer
from app.domain.schedule import Card, after_answer

# How many phrases one repetition has. The rest wait: a long list after a break scares people away.
REVIEW_SIZE = 20

# new: not answered yet; due: time to repeat it; again: the last answer was wrong, so it is
# repeated at the end of this practice, even after a reload; waiting: it will come back later;
# done: learned, it does not come back.
State = Literal["new", "due", "again", "waiting", "done"]

# What the page of the topic is, so that the button to it has the right name.
PageKind = Literal["rule", "words", "letters"]


class NotFoundError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class PracticeItem:
    skill: Skill
    topic: Topic
    exercise: ChoiceExercise | SentenceExercise
    state: State
    page: PageKind


@dataclass(frozen=True, slots=True)
class AnswerResult:
    exercise: ChoiceExercise | SentenceExercise
    verdict: Verdict
    returns_at: datetime | None


def _to_card(row: ReviewCard | None) -> Card | None:
    return Card(row.stage, row.due_at, row.learned_at) if row else None


def _state(card: Card | None, last: str | None, now: datetime) -> State:
    if card is not None and card.learned_at is None:
        if card.is_due(now):
            return "due"
        return "waiting" if last == Verdict.CORRECT else "again"
    return "done" if last else "new"


def _page_kind(page: Rule | None) -> PageKind:
    kind: PageKind = page.payload["kind"] if page else "rule"
    return kind


def list_practice(
    session: Session, user: User, skill_code: str, now: datetime, *, is_extra: bool = False
) -> tuple[Skill, Topic, list[PracticeItem]]:
    skill = session.get(Skill, skill_code)
    topic = skill.topic if skill else None
    if skill is None or topic is None:
        raise NotFoundError(skill_code)
    exercises = session.scalars(
        select(Exercise)
        .where(
            Exercise.skill_code == skill_code,
            Exercise.is_active,
            Exercise.is_extra == is_extra,
        )
        .order_by(Exercise.position)
    ).all()
    cards = {
        row.exercise_id: row
        for row in session.scalars(select(ReviewCard).where(ReviewCard.user_id == user.id))
    }
    last_verdicts: dict[str, str] = dict(
        session.execute(
            select(Attempt.exercise_id, Attempt.verdict)
            .where(Attempt.user_id == user.id)
            .ext(distinct_on(Attempt.exercise_id))
            .order_by(Attempt.exercise_id, Attempt.id.desc())
        ).all()
    )
    page = _page_kind(session.get(Rule, skill_code))
    items = [
        PracticeItem(
            skill=skill,
            topic=topic,
            exercise=read_exercise(row.payload),
            state=_state(_to_card(cards.get(row.id)), last_verdicts.get(row.id), now),
            page=page,
        )
        for row in exercises
    ]
    return skill, topic, items


def list_due(session: Session, user: User, now: datetime) -> list[PracticeItem]:
    """What to repeat now, from all topics of the language. Mistakes come first, then what was
    right, the oldest first. Topics take turns: guessing by the topic would teach nothing."""
    rows = session.execute(
        select(Skill, Topic, Exercise, Rule, ReviewCard.stage)
        .join(Topic, Topic.code == Skill.topic_code)
        .join(Exercise, Exercise.skill_code == Skill.code)
        .join(ReviewCard, ReviewCard.exercise_id == Exercise.id)
        .outerjoin(Rule, Rule.skill_code == Skill.code)
        .where(
            ReviewCard.user_id == user.id,
            ReviewCard.learned_at.is_(None),
            ReviewCard.due_at <= now,
            Exercise.is_active,
            Skill.language == user.target_language,
        )
        .order_by(ReviewCard.stage > 0, ReviewCard.due_at, Exercise.id)
        .limit(REVIEW_SIZE)
    ).all()
    seen: Counter[tuple[bool, str]] = Counter()
    turns: list[tuple[bool, int]] = []
    for skill, _, _, _, stage in rows:
        group = (stage > 0, skill.code)
        turns.append((stage > 0, seen[group]))
        seen[group] += 1
    mixed = [row for _, row in sorted(zip(turns, rows, strict=True), key=lambda pair: pair[0])]
    return [
        PracticeItem(
            skill=skill,
            topic=topic,
            exercise=read_exercise(exercise.payload),
            state="due",
            page=_page_kind(page),
        )
        for skill, topic, exercise, page, _ in mixed
    ]


def answer_exercise(
    session: Session, user: User, exercise_id: str, answer: str, now: datetime
) -> AnswerResult:
    """Check the answer, then save the attempt and its review card in one transaction."""
    row = session.get(Exercise, exercise_id)
    if row is None or not row.is_active:
        raise NotFoundError(exercise_id)
    exercise = read_exercise(row.payload)
    if isinstance(exercise, SentenceExercise):
        verdict = exercise.check(answer)
    else:
        verdict = check_answer(answer, exercise.accepted, exercise.options)

    # Two quick answers must not overwrite each other's card, so they take turns.
    session.refresh(user, with_for_update=True)
    session.add(
        Attempt(
            user_id=user.id,
            exercise_id=exercise_id,
            answer=answer,
            verdict=verdict,
            created_at=now,
        )
    )
    stored = session.get(ReviewCard, (user.id, exercise_id))
    card = after_answer(_to_card(stored), is_correct=verdict.is_correct, now=now)
    session.merge(
        ReviewCard(
            user_id=user.id,
            exercise_id=exercise_id,
            stage=card.stage,
            due_at=card.due_at,
            learned_at=card.learned_at,
        )
    )
    returns_at = card.due_at if card.learned_at is None else None
    return AnswerResult(exercise, verdict, returns_at)
