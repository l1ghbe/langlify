"""Course content: reads JSON files, validates them and copies them into the database."""

from pathlib import Path
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import Exercise, Skill, User
from app.db.session import get_engine

BaseLanguage = Literal["ru", "en"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class LocalizedText(StrictModel):
    """The same thought, written separately for each language of explanations."""

    ru: str = Field(min_length=1)
    en: str = Field(min_length=1)

    def in_language(self, language: BaseLanguage) -> str:
        return self.ru if language == "ru" else self.en


class EndingExercise(StrictModel):
    """Choose the ending: "Poproszę kaw" + "ę" + "."."""

    id: str
    kind: Literal["ending"]
    before: str
    after: str
    options: list[str] = Field(min_length=2)
    accepted: list[str] = Field(min_length=1)
    translation: LocalizedText
    reason: LocalizedText
    mistakes: dict[str, LocalizedText] = {}
    checks: list[Literal["dictionary", "sources", "second_reading"]] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def options_make_sense(self) -> Self:
        if len(set(self.options)) != len(self.options):
            raise ValueError(f"{self.id}: options repeat")
        if not set(self.accepted) <= set(self.options):
            raise ValueError(f"{self.id}: an accepted ending is missing from the options")
        if set(self.mistakes) != set(self.options) - set(self.accepted):
            raise ValueError(f"{self.id}: every wrong option needs its own explanation")
        return self

    @property
    def solution(self) -> str:
        return f"{self.before}{self.accepted[0]}{self.after}"


class SkillInfo(StrictModel):
    code: str
    language: str
    level: Literal["A1", "A2", "B1"]
    title: LocalizedText


class SkillFile(StrictModel):
    skill: SkillInfo
    sources: list[str]
    exercises: list[EndingExercise] = Field(min_length=1)


def read_content(content_dir: Path) -> list[SkillFile]:
    paths = sorted(content_dir.glob("*/exercises/*.json"))
    files = [SkillFile.model_validate_json(path.read_text(encoding="utf-8")) for path in paths]
    ids = [exercise.id for file in files for exercise in file.exercises]
    if len(set(ids)) != len(ids):
        raise ValueError("exercise ids must be unique")
    return files


def load_content(session: Session, files: list[SkillFile]) -> None:
    """Safe to run again: changed items are updated, removed ones are hidden."""
    session.execute(update(Exercise).values(is_active=False))
    for file in files:
        skill = file.skill.model_dump()
        session.execute(
            insert(Skill).values(skill).on_conflict_do_update(index_elements=["code"], set_=skill)
        )
        for position, exercise in enumerate(file.exercises):
            row = {
                "id": exercise.id,
                "skill_code": file.skill.code,
                "position": position,
                "kind": exercise.kind,
                "payload": exercise.model_dump(),
                "is_active": True,
            }
            session.execute(
                insert(Exercise).values(row).on_conflict_do_update(index_elements=["id"], set_=row)
            )


def ensure_local_user(session: Session) -> None:
    """There is no sign-in yet, so the app works with one local user."""
    if session.scalar(select(User).limit(1)) is None:
        session.add(User(display_name="Local user", base_language="ru", ui_language=None))


def main() -> None:
    with Session(get_engine()) as session, session.begin():
        load_content(session, read_content(get_settings().content_dir))
        ensure_local_user(session)


if __name__ == "__main__":
    main()
