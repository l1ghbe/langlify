"""Use case: a mock exam. Parts go one after another, each with its own time."""

from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content import ExamPage, ExamTest, ExamTestPart
from app.db.models import TestSession, User
from app.services.exams import read_exam
from app.services.practice import NotFoundError

# The last answers may be on their way when the time is over.
GRACE = timedelta(seconds=10)


class WrongMomentError(Exception):
    """This part cannot be started or answered now."""


class PartState(StrEnum):
    WAITING = "waiting"
    RUNNING = "running"
    DONE = "done"


@dataclass(frozen=True)
class PartProgress:
    part: ExamTestPart
    state: PartState
    # Only while the part is running.
    ends_at: datetime | None
    answers: dict[str, str]

    @property
    def right(self) -> int:
        return sum(
            question.is_right(self.answers.get(key, ""))
            for key, question in self.part.questions.items()
        )


@dataclass(frozen=True)
class TestProgress:
    __test__ = False

    page: ExamPage
    # None: not started yet.
    started_at: datetime | None
    parts: list[PartProgress]

    @property
    def is_finished(self) -> bool:
        return all(part.state is PartState.DONE for part in self.parts)


def _progress(part: ExamTestPart, saved: dict[str, Any] | None, now: datetime) -> PartProgress:
    if saved is None:
        return PartProgress(part, PartState.WAITING, None, {})
    ends_at = datetime.fromisoformat(saved["started_at"]) + timedelta(minutes=part.minutes)
    # Nobody has to press a button for the time to be over.
    is_done = saved["is_finished"] or now > ends_at + GRACE
    state = PartState.DONE if is_done else PartState.RUNNING
    return PartProgress(part, state, None if is_done else ends_at, saved["answers"])


def _of(page: ExamPage, test: ExamTest, saved: TestSession | None, now: datetime) -> TestProgress:
    parts = saved.parts if saved else {}
    return TestProgress(
        page,
        saved.started_at if saved else None,
        [_progress(part, parts.get(part.part), now) for part in test.parts],
    )


def _read_test(session: Session, user: User, code: str, test_id: str) -> tuple[ExamPage, ExamTest]:
    _, page = read_exam(session, user, code)
    test = next((item for item in page.tests if item.id == test_id), None)
    if test is None:
        raise NotFoundError(test_id)
    return page, test


def _tries(session: Session, user: User, test: ExamTest) -> list[TestSession]:
    """The newest first."""
    return list(
        session.scalars(
            select(TestSession)
            .where(
                TestSession.user_id == user.id,
                TestSession.exam == test.exam,
                TestSession.test == test.id,
            )
            .order_by(TestSession.started_at.desc())
        )
    )


def read_test(
    session: Session, user: User, code: str, test_id: str, now: datetime
) -> tuple[TestProgress, list[TestProgress]]:
    """The latest try, and the finished ones before it."""
    page, test = _read_test(session, user, code, test_id)
    latest, *earlier = [_of(page, test, item, now) for item in _tries(session, user, test)] or [
        _of(page, test, None, now)
    ]
    return latest, [item for item in earlier if item.is_finished]


def _lock(session: Session, user: User) -> None:
    """Two quick presses must not start two tries, or lose an answer."""
    session.execute(select(User.id).where(User.id == user.id).with_for_update())


def start_part(
    session: Session, user: User, code: str, test_id: str, part: str, now: datetime
) -> None:
    _lock(session, user)
    page, test = _read_test(session, user, code, test_id)
    if part not in [item.part for item in test.parts]:
        raise NotFoundError(part)
    latest = next(iter(_tries(session, user, test)), None)
    if latest is None or _of(page, test, latest, now).is_finished:
        latest = TestSession(
            user_id=user.id, exam=test.exam, test=test.id, started_at=now, parts={}
        )
        session.add(latest)
    progress = _of(page, test, latest, now).parts
    current = next(item for item in progress if item.state is not PartState.DONE)
    if current.part.part != part:
        raise WrongMomentError("Parts go in their order")
    if current.state is PartState.RUNNING:
        # Pressed twice: the clock is not started again.
        return
    started = {"started_at": now.isoformat(), "is_finished": False, "answers": {}}
    latest.parts = {**latest.parts, part: started}


def save_answers(
    session: Session,
    user: User,
    code: str,
    test_id: str,
    part: str,
    answers: dict[str, str],
    is_finished: bool,
    now: datetime,
) -> None:
    _lock(session, user)
    page, test = _read_test(session, user, code, test_id)
    latest = next(iter(_tries(session, user, test)), None)
    progress = next(
        (item for item in _of(page, test, latest, now).parts if item.part.part == part), None
    )
    if progress is None:
        raise NotFoundError(part)
    if latest is None or progress.state is not PartState.RUNNING:
        raise WrongMomentError("This part is not running")
    known = {key: answers[key] for key in progress.part.questions if key in answers}
    saved = {**latest.parts[part], "answers": known, "is_finished": is_finished}
    latest.parts = {**latest.parts, part: saved}


def drop_test(session: Session, user: User, code: str, test_id: str, now: datetime) -> None:
    """Forgets a try that was not finished. Finished ones stay."""
    _lock(session, user)
    page, test = _read_test(session, user, code, test_id)
    latest = next(iter(_tries(session, user, test)), None)
    if latest is not None and not _of(page, test, latest, now).is_finished:
        session.delete(latest)
