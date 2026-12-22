"""Use case: the exam that the user prepares for."""

from datetime import date

from sqlalchemy.orm import Session

from app.content import ExamPage, ExamPart, ExamPractice, ExamTask
from app.db.models import Exam, User
from app.services.practice import NotFoundError


class WrongGoalError(Exception):
    """There is no such exam, or it does not take place on this day."""


def read_exam(session: Session, user: User, code: str) -> tuple[Exam, ExamPage]:
    exam = session.get(Exam, code)
    if exam is None or exam.language != user.target_language:
        raise NotFoundError(code)
    return exam, ExamPage.model_validate(exam.page)


def set_goal(session: Session, user: User, code: str | None, day: date | None) -> None:
    """The exam and its date change together: a date means nothing without its exam."""
    if code is None:
        if day is not None:
            raise WrongGoalError("A date needs an exam")
    else:
        try:
            _, page = read_exam(session, user, code)
        except NotFoundError:
            raise WrongGoalError("Unknown exam") from None
        if day is not None and day not in [item.first for item in page.sessions]:
            raise WrongGoalError("The exam does not take place on this day")
    user.exam = code
    user.exam_date = day


def read_practice(
    session: Session, user: User, code: str, part_code: str
) -> tuple[ExamPart, ExamPractice]:
    _, page = read_exam(session, user, code)
    practice = next((item for item in page.practice if item.part == part_code), None)
    if practice is None:
        raise NotFoundError(part_code)
    return next(part for part in page.parts if part.code == part_code), practice


def find_task(practice: ExamPractice, task_id: str) -> ExamTask:
    task = next((task for task in practice.tasks if task.id == task_id), None)
    if task is None:
        raise NotFoundError(task_id)
    return task
