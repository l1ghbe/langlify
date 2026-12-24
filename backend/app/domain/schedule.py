"""When a phrase comes back. Pure functions: the current time is always passed in."""

from dataclasses import dataclass
from datetime import datetime, timedelta

INTERVALS = (timedelta(days=1), timedelta(days=7), timedelta(days=30))
# A phrase that was right the first time skips the first interval, which is for mistakes.
FIRST_STAGE = 1


@dataclass(frozen=True, slots=True)
class Card:
    stage: int
    due_at: datetime
    learned_at: datetime | None = None

    def is_due(self, now: datetime) -> bool:
        return self.learned_at is None and self.due_at <= now


def after_answer(card: Card | None, *, is_correct: bool, now: datetime) -> Card:
    """Return the card as it should be after an answer."""
    if not is_correct:
        return Card(stage=0, due_at=now + INTERVALS[0])
    if card is None:
        return Card(stage=FIRST_STAGE, due_at=now + INTERVALS[FIRST_STAGE])
    if not card.is_due(now):
        return card
    next_stage = card.stage + 1
    if next_stage == len(INTERVALS):
        return Card(stage=card.stage, due_at=card.due_at, learned_at=now)
    return Card(stage=next_stage, due_at=now + INTERVALS[next_stage])


def days_until(moment: datetime, now: datetime) -> int:
    """Whole days, rounded up: 23 hours and 59 minutes are still "in 1 day", not "in 0 days"."""
    return -((now - moment) // timedelta(days=1))
