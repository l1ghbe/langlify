from datetime import UTC, datetime, timedelta

from app.domain.schedule import Card, after_answer

NOW = datetime(2027, 1, 1, tzinfo=UTC)


def test_first_correct_answer_needs_no_card() -> None:
    assert after_answer(None, is_correct=True, now=NOW) is None


def test_mistake_comes_back_after_a_day_a_week_and_a_month() -> None:
    now = NOW
    card = after_answer(None, is_correct=False, now=now)
    waits = []
    while card is not None and card.learned_at is None:
        waits.append((card.due_at - now).days)
        now = card.due_at
        card = after_answer(card, is_correct=True, now=now)
    assert waits == [1, 7, 30]


def test_correct_answer_before_the_due_date_changes_nothing() -> None:
    card = Card(stage=1, due_at=NOW + timedelta(days=3))
    assert after_answer(card, is_correct=True, now=NOW) == card


def test_new_mistake_starts_again() -> None:
    learned = Card(stage=2, due_at=NOW, learned_at=NOW)
    assert after_answer(learned, is_correct=False, now=NOW) == Card(
        stage=0, due_at=NOW + timedelta(days=1)
    )
