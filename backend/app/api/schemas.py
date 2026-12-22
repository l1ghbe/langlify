"""What the API receives and returns."""

from typing import Literal, Self

from pydantic import BaseModel, Field

from app.content import BaseLanguage, EndingRow, RuleExample, RulePage, RulePoint, WordPage
from app.domain.answers import Verdict
from app.services.practice import PageKind, State


class MeOut(BaseModel):
    product_name: str
    base_language: BaseLanguage
    ui_language: BaseLanguage
    # None: the user has not chosen where to start.
    level: str | None
    exam: str | None


class MeUpdate(BaseModel):
    base_language: BaseLanguage | None = None
    ui_language: BaseLanguage | None = None
    level: str | None = None
    # Sent as null: no exam is planned.
    exam: str | None = None


class ExerciseOut(BaseModel):
    """Sent before the answer, so it must not contain the solution."""

    id: str
    skill: str
    topic: str
    kind: Literal["ending", "word"]
    before: str
    after: str
    options: list[str]
    translation: str
    state: State
    # What its topic has to read: a rule or a list of words.
    page: PageKind


class ExampleOut(BaseModel):
    """The part that changes is in brackets: "Piję kaw[ę]."."""

    text: str
    translation: str


class PartOut(BaseModel):
    """A topic at one level. Its code opens the page and the exercises."""

    code: str
    level: str
    title: str | None
    # 0: the part is not written yet.
    total: int
    answered: int
    due: int


class TopicOut(BaseModel):
    code: str
    name: str
    title: str
    example: ExampleOut
    parts: list[PartOut]
    # All parts together.
    total: int
    answered: int
    due: int


class LevelOut(BaseModel):
    code: str
    title: str
    about: str
    start: str
    # Codes of parts, in the recommended order.
    parts: list[str]


class SectionOut(BaseModel):
    code: str
    title: str
    about: str
    topics: list[TopicOut]


class NextTopicOut(BaseModel):
    code: str
    name: str
    is_started: bool


class ExamOut(BaseModel):
    code: str
    level: str
    title: str
    start: str


class HomeOut(BaseModel):
    language: str
    due: int
    next_topic: NextTopicOut | None
    levels: list[LevelOut]
    exams: list[ExamOut]
    sections: list[SectionOut]


class SkillOut(BaseModel):
    code: str
    level: str
    title: str
    exercises: list[ExerciseOut]


class RulePointOut(BaseModel):
    text: str
    example: ExampleOut


class SignalWordOut(BaseModel):
    word: str
    kind: Literal["verb", "preposition"]
    meaning: str
    example: ExampleOut
    contrast: RulePointOut | None


class EndingRowOut(BaseModel):
    who: str
    base: str | None
    form: str
    note: str


class VerbTableOut(BaseModel):
    verb: str
    meaning: str
    note: str
    rows: list[EndingRowOut]


class RuleOut(BaseModel):
    kind: Literal["rule"] = "rule"
    name: str
    title: str
    idea: RulePointOut
    when: list[RulePointOut]
    signals: list[SignalWordOut]
    # Empty for a verb.
    singular: list[EndingRowOut]
    plural: list[EndingRowOut]
    # Empty for a noun.
    verbs: list[VerbTableOut]
    traps: list[RulePointOut]

    @classmethod
    def of(cls, rule: RulePage, language: BaseLanguage) -> Self:
        def example(item: RuleExample) -> ExampleOut:
            return ExampleOut(text=item.text, translation=item.translation.in_language(language))

        def point(item: RulePoint) -> RulePointOut:
            return RulePointOut(text=item.text.in_language(language), example=example(item.example))

        def row(item: EndingRow) -> EndingRowOut:
            return EndingRowOut(
                who=item.who.in_language(language),
                base=item.base,
                form=item.form,
                note=item.note.in_language(language),
            )

        return cls(
            name=rule.name,
            title=rule.title.in_language(language),
            idea=point(rule.idea),
            when=[point(item) for item in rule.when],
            signals=[
                SignalWordOut(
                    word=item.word,
                    kind=item.kind,
                    meaning=item.meaning.in_language(language),
                    example=example(item.example),
                    contrast=point(item.contrast) if item.contrast else None,
                )
                for item in rule.signals
            ],
            singular=[row(item) for item in rule.endings.singular] if rule.endings else [],
            plural=[row(item) for item in rule.endings.plural] if rule.endings else [],
            verbs=[
                VerbTableOut(
                    verb=table.verb,
                    meaning=table.meaning.in_language(language),
                    note=table.note.in_language(language),
                    rows=[
                        EndingRowOut(
                            who=person.meaning.in_language(language),
                            base=None,
                            form=form,
                            note=person.word,
                        )
                        for person, form in zip(conjugation.persons, table.forms, strict=True)
                    ],
                )
                for conjugation in rule.conjugations
                for table in conjugation.verbs
            ],
            traps=[point(item) for item in rule.traps],
        )


class WordOut(BaseModel):
    word: str
    gender: Literal["m", "f", "n"] | None
    forms: list[str] | None
    swatch: str | None
    meaning: str
    note: str | None
    example: ExampleOut


class WordListOut(BaseModel):
    kind: Literal["words"] = "words"
    name: str
    title: str
    about: str
    words: list[WordOut]

    @classmethod
    def of(cls, page: WordPage, language: BaseLanguage) -> Self:
        return cls(
            name=page.name,
            title=page.title.in_language(language),
            about=page.about.in_language(language),
            words=[
                WordOut(
                    word=item.word,
                    gender=item.gender,
                    forms=item.forms,
                    swatch=item.swatch,
                    meaning=item.meaning.in_language(language),
                    note=item.note.in_language(language) if item.note else None,
                    example=ExampleOut(
                        text=item.example.text,
                        translation=item.example.translation.in_language(language),
                    ),
                )
                for item in page.words
            ],
        )


class AttemptIn(BaseModel):
    answer: str = Field(min_length=1, max_length=200)


class AttemptOut(BaseModel):
    verdict: Verdict
    accepted: str
    solution: str
    reason: str
    # Counted here, because the server clock can be moved during development.
    returns_in_days: int | None
