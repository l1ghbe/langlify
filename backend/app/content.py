"""Course content: reads JSON files, validates them and copies them into the database."""

import re
from pathlib import Path
from typing import Annotated, Literal, NamedTuple, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import Exercise, Rule, Skill, User
from app.db.session import get_engine

BaseLanguage = Literal["ru", "en"]
Check = Literal["dictionary", "sources", "second_reading"]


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
    checks: list[Check] = []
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


# The ending is in brackets: "Piję kaw[ę]." Empty brackets mean that nothing is added: "dom[]".
MarkedText = Annotated[str, Field(pattern=r"^[^\[\]]*(\[[^\[\]]*\][^\[\]]*)+$")]


def marked_words(text: str) -> list[str]:
    """The words with a marked ending, without the brackets: "Piję kaw[ę]." gives ["kawę"]."""
    return [word.replace("[", "").replace("]", "") for word in re.findall(r"\w*\[\w*\]\w*", text)]


class RuleExample(StrictModel):
    pl: MarkedText
    translation: LocalizedText
    # Set only when the example shows another case, for contrast.
    case: Literal["acc", "gen", "inst", "loc"] | None = None


class RulePoint(StrictModel):
    text: LocalizedText
    example: RuleExample


class SignalWord(StrictModel):
    """A verb or a preposition that requires this form."""

    word: str
    kind: Literal["verb", "preposition"]
    meaning: LocalizedText
    example: RuleExample
    contrast: RulePoint | None = None


class EndingRow(StrictModel):
    who: LocalizedText
    base: str
    form: MarkedText
    note: LocalizedText


class EndingTables(StrictModel):
    singular: list[EndingRow] = Field(min_length=1)
    plural: list[EndingRow] = Field(min_length=1)


class RulePage(StrictModel):
    """When do I need this, and what do I change? The parts are described in SPEC, "Rule pages"."""

    skill: str
    name: str
    title: LocalizedText
    idea: RulePoint
    when: list[RulePoint] = Field(min_length=1)
    signals: list[SignalWord] = Field(min_length=1)
    endings: EndingTables
    traps: list[RulePoint] = Field(min_length=1)
    sources: list[str] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False

    @property
    def examples(self) -> list[RuleExample]:
        points = [self.idea, *self.when, *self.traps]
        contrasts = [signal.contrast.example for signal in self.signals if signal.contrast]
        return [
            *(point.example for point in points),
            *(signal.example for signal in self.signals),
            *contrasts,
        ]


class Content(NamedTuple):
    skills: list[SkillFile]
    rules: list[RulePage]


def read_content(content_dir: Path) -> Content:
    paths = sorted(content_dir.glob("*/exercises/*.json"))
    files = [SkillFile.model_validate_json(path.read_text(encoding="utf-8")) for path in paths]
    ids = [exercise.id for file in files for exercise in file.exercises]
    if len(set(ids)) != len(ids):
        raise ValueError("exercise ids must be unique")

    rule_paths = sorted(content_dir.glob("*/rules/*.json"))
    rules = [RulePage.model_validate_json(path.read_text(encoding="utf-8")) for path in rule_paths]
    if sorted(rule.skill for rule in rules) != sorted(file.skill.code for file in files):
        raise ValueError("every topic needs exactly one rule page")
    return Content(files, rules)


def load_content(session: Session, content: Content) -> None:
    """Safe to run again: changed items are updated, removed ones are hidden."""
    session.execute(update(Exercise).values(is_active=False))
    session.execute(delete(Rule))
    for file in content.skills:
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
    session.add_all(
        Rule(skill_code=rule.skill, payload=rule.model_dump()) for rule in content.rules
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
