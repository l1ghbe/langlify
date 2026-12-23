"""Use case: reading a story step by step."""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content import StoryAnswer, StoryFile
from app.db.models import Story, StoryProgress, User
from app.domain.answers import Verdict, check_answer
from app.services.practice import NotFoundError


@dataclass(frozen=True, slots=True)
class ReadStory:
    story: StoryFile
    step: int
    is_completed: bool


def _with_progress(story: Story, progress: StoryProgress | None) -> ReadStory:
    file = StoryFile.model_validate(story.payload)
    if progress is None:
        return ReadStory(file, 0, False)
    # The story may have become shorter since then.
    step = min(progress.step, len(file.steps))
    return ReadStory(file, step, progress.completed_at is not None)


def list_stories(session: Session, user: User) -> list[ReadStory]:
    rows = session.execute(
        select(Story, StoryProgress)
        .outerjoin(
            StoryProgress,
            (StoryProgress.story == Story.code) & (StoryProgress.user_id == user.id),
        )
        .where(Story.language == user.target_language)
        .order_by(Story.position)
    )
    return [_with_progress(story, progress) for story, progress in rows]


def read_story(session: Session, user: User, code: str) -> ReadStory:
    story = session.get(Story, code)
    if story is None or story.language != user.target_language:
        raise NotFoundError(code)
    return _with_progress(story, session.get(StoryProgress, (user.id, code)))


def answer_step(
    session: Session, user: User, code: str, number: int, answer: str
) -> tuple[Verdict, StoryAnswer]:
    """Nothing is saved: a mistake in a story costs nothing."""
    steps = read_story(session, user, code).story.steps
    step = steps[number] if 0 <= number < len(steps) else None
    if not isinstance(step, StoryAnswer):
        raise NotFoundError(f"{code}/{number}")
    return check_answer(answer, step.accepted, step.options), step


def save_step(session: Session, user: User, code: str, step: int, now: datetime) -> None:
    total = len(read_story(session, user, code).story.steps)
    if not 0 <= step <= total:
        raise NotFoundError(f"{code}/{step}")
    saved = session.get(StoryProgress, (user.id, code))
    completed_at = saved.completed_at if saved else None
    if step == total:
        completed_at = completed_at or now
    session.merge(StoryProgress(user_id=user.id, story=code, step=step, completed_at=completed_at))
