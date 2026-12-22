"""Course content: reads JSON files, validates them and copies them into the database."""

import re
from pathlib import Path
from typing import Annotated, Literal, NamedTuple, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator
from sqlalchemy import delete, select, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import Exercise, Rule, Section, Skill, User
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


class ChoiceExercise(StrictModel):
    """Choose what is missing: an ending ("Poproszę kaw" + "ę") or a word ("Poproszę " + "kawę")."""

    id: str
    kind: Literal["ending", "word"]
    before: str
    after: str
    options: list[str] = Field(min_length=2)
    accepted: list[str] = Field(min_length=1)
    # One or many. Only the dictionary check needs it.
    number: Literal["sg", "pl"] = "sg"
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


class SkillFile(StrictModel):
    skill: str
    sources: list[str]
    exercises: list[ChoiceExercise] = Field(min_length=1)


# The part that changes is in brackets, wherever it is: "Piję kaw[ę].", "[Będę] czytać."
# Empty brackets mean that nothing is added: "dom[]".
MarkedText = Annotated[str, Field(pattern=r"^[^\[\]]*(\[[^\[\]]*\][^\[\]]*)+$")]


def marked_words(text: str) -> list[str]:
    """The words with a marked part, without the brackets: "Piję kaw[ę]." gives ["kawę"]."""
    return [word.replace("[", "").replace("]", "") for word in re.findall(r"\w*\[\w*\]\w*", text)]


class Example(StrictModel):
    text: MarkedText
    translation: LocalizedText


class RuleExample(Example):
    # Set only when the example shows another case, for contrast.
    case: Literal["nom", "gen", "dat", "acc", "inst", "loc", "voc"] | None = None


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
    # None: the form is the dictionary one, so there is nothing to compare it with.
    base: str | None
    form: MarkedText
    note: LocalizedText


class EndingTables(StrictModel):
    singular: list[EndingRow] = Field(min_length=1)
    plural: list[EndingRow] = Field(min_length=1)


class RulePage(StrictModel):
    """When do I need this, and what do I change? The parts are described in SPEC, "Rule pages"."""

    kind: Literal["rule"] = "rule"
    skill: str
    name: str
    title: LocalizedText
    idea: RulePoint
    when: list[RulePoint] = Field(min_length=1)
    # Empty if the form does not depend on a verb or a preposition.
    signals: list[SignalWord] = []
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


class Word(StrictModel):
    word: str
    # Only a noun with a singular has a gender. An adjective has three forms instead.
    gender: Literal["m", "f", "n"] | None = None
    forms: list[str] | None = Field(default=None, min_length=3, max_length=3)
    # The colour itself, for the names of colours.
    swatch: str | None = Field(default=None, pattern="^#[0-9a-f]{6}$")
    meaning: LocalizedText
    example: Example
    # Only if there is something to remember: the word never changes, or its gender surprises.
    note: LocalizedText | None = None


class WordPage(StrictModel):
    """The page of a word topic. The parts are described in SPEC, "Word topics"."""

    kind: Literal["words"]
    skill: str
    name: str
    title: LocalizedText
    about: LocalizedText
    words: list[Word] = Field(min_length=1)
    sources: list[str] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False


# What a topic has to read before its exercises.
type Page = RulePage | WordPage


class Topic(StrictModel):
    code: str
    level: Literal["A1", "A2", "B1"]
    # In the language itself: "biernik".
    name: str
    title: LocalizedText
    example: Example


class CourseSection(StrictModel):
    code: str
    title: LocalizedText
    about: LocalizedText
    topics: list[Topic] = Field(min_length=1)


class Course(StrictModel):
    """The home screen of one language: its sections and topics, in order."""

    language: str
    sections: list[CourseSection] = Field(min_length=1)

    @property
    def topics(self) -> list[Topic]:
        return [topic for section in self.sections for topic in section.topics]


class Content(NamedTuple):
    courses: list[Course]
    skills: list[SkillFile]
    rules: list[RulePage]
    words: list[WordPage]

    @property
    def pages(self) -> list[Page]:
        return [*self.rules, *self.words]


def _read[Model: BaseModel](content_dir: Path, pattern: str, model: type[Model]) -> list[Model]:
    paths = sorted(content_dir.glob(pattern))
    return [model.model_validate_json(path.read_text(encoding="utf-8")) for path in paths]


def _has_repeats(items: list[str]) -> bool:
    return len(set(items)) != len(items)


def read_content(content_dir: Path) -> Content:
    """Every folder is a language. Nothing here depends on which one."""
    courses = _read(content_dir, "*/course.json", Course)
    skills = _read(content_dir, "*/exercises/*.json", SkillFile)
    rules = _read(content_dir, "*/rules/*.json", RulePage)
    words = _read(content_dir, "*/words/*.json", WordPage)
    content = Content(courses, skills, rules, words)

    topics = [topic.code for course in courses for topic in course.topics]
    if _has_repeats(topics):
        raise ValueError("topic codes must be unique")
    if _has_repeats([exercise.id for file in skills for exercise in file.exercises]):
        raise ValueError("exercise ids must be unique")
    written = sorted(file.skill for file in skills)
    if sorted(page.skill for page in content.pages) != written or _has_repeats(written):
        raise ValueError("every topic with exercises needs exactly one rule page or word list")
    if unknown := set(written) - set(topics):
        raise ValueError(f"topics missing from course.json: {sorted(unknown)}")
    return content


def load_content(session: Session, content: Content) -> None:
    """Safe to run again: changed items are updated, removed ones are hidden."""
    session.execute(update(Exercise).values(is_active=False))
    session.execute(update(Skill).values(section_code=None))
    session.execute(delete(Rule))
    session.execute(delete(Section))
    for course in content.courses:
        _load_course(session, course)
    for file in content.skills:
        for position, exercise in enumerate(file.exercises):
            row = {
                "id": exercise.id,
                "skill_code": file.skill,
                "position": position,
                "kind": exercise.kind,
                "payload": exercise.model_dump(),
                "is_active": True,
            }
            session.execute(
                insert(Exercise).values(row).on_conflict_do_update(index_elements=["id"], set_=row)
            )
    session.add_all(
        Rule(skill_code=page.skill, payload=page.model_dump()) for page in content.pages
    )


def _load_course(session: Session, course: Course) -> None:
    for section_position, section in enumerate(course.sections):
        session.execute(
            insert(Section).values(
                code=section.code,
                language=course.language,
                position=section_position,
                title=section.title.model_dump(),
                about=section.about.model_dump(),
            )
        )
        for position, topic in enumerate(section.topics):
            row = {
                **topic.model_dump(),
                "language": course.language,
                "section_code": section.code,
                "position": position,
            }
            session.execute(
                insert(Skill).values(row).on_conflict_do_update(index_elements=["code"], set_=row)
            )


def ensure_local_user(session: Session) -> None:
    """There is no sign-in yet, so the app works with one local user."""
    if session.scalar(select(User).limit(1)) is None:
        session.add(
            User(
                display_name="Local user",
                target_language="pl",
                base_language="ru",
                ui_language=None,
            )
        )


def main() -> None:
    with Session(get_engine()) as session, session.begin():
        load_content(session, read_content(get_settings().content_dir))
        ensure_local_user(session)


if __name__ == "__main__":
    main()
