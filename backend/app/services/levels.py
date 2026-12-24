"""Use case: what a level means, and a test of it. There is no clock: it is not an exam."""

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.content import LevelArea, LevelPage
from app.db.models import Level, TestSession, User
from app.services.practice import NotFoundError

TEST = "level"


@dataclass(frozen=True)
class AreaResult:
    area: LevelArea
    answers: dict[str, str]

    @property
    def right(self) -> int:
        return sum(
            question.is_right(self.answers.get(key, ""))
            for key, question in self.area.questions.items()
        )


@dataclass(frozen=True)
class LevelTry:
    taken_at: datetime
    areas: list[AreaResult]

    @property
    def to_repeat(self) -> list[str]:
        """Topics with a mistake, the ones with more mistakes first."""
        wrong = [
            question.topic
            for item in self.areas
            for key, question in item.area.questions.items()
            if question.topic and not question.is_right(item.answers.get(key, ""))
        ]
        return sorted(dict.fromkeys(wrong), key=lambda topic: -wrong.count(topic))


def level_scope(level: Level) -> str:
    """Where the drafts of this level are kept."""
    return f"{level.language}.level.{level.code.lower()}/practice"


def _code(user: User, level: str) -> str:
    return f"{user.target_language}.level.{level.lower()}"


def _try(page: LevelPage, saved: TestSession) -> LevelTry:
    return LevelTry(
        saved.started_at,
        [AreaResult(area, saved.parts.get(area.code, {})) for area in page.areas],
    )


def read_level(session: Session, user: User, code: str) -> tuple[Level, LevelPage, LevelTry | None]:
    """The page, and the latest try of the test."""
    level = session.get(Level, (user.target_language, code))
    if level is None or level.page is None:
        raise NotFoundError(code)
    page = LevelPage.model_validate(level.page)
    saved = session.scalar(
        select(TestSession)
        .where(TestSession.user_id == user.id, TestSession.exam == _code(user, code))
        .order_by(TestSession.started_at.desc())
        .limit(1)
    )
    return level, page, _try(page, saved) if saved else None


def is_passed(page: LevelPage, latest: LevelTry) -> bool:
    """Every part has to be enough: one strong part must not hide a weak one."""
    return all(
        item.right * 100 >= page.pass_percent * len(item.area.questions) for item in latest.areas
    )


def finish_level_test(
    session: Session, user: User, code: str, answers: dict[str, dict[str, str]], now: datetime
) -> None:
    """A question may be left out: it counts as a mistake. Unknown ones are not saved."""
    _, page, _ = read_level(session, user, code)
    if not page.areas:
        raise NotFoundError(code)
    session.add(
        TestSession(
            user_id=user.id,
            exam=_code(user, code),
            test=TEST,
            started_at=now,
            parts={
                area.code: {
                    key: answers[area.code][key]
                    for key in area.questions
                    if key in answers.get(area.code, {})
                }
                for area in page.areas
            },
        )
    )
    session.flush()
