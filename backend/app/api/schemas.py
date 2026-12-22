"""What the API receives and returns."""

from typing import Literal, Self

from pydantic import BaseModel, Field

from app.content import BaseLanguage, EndingRow, RuleExample, RulePage, RulePoint
from app.domain.answers import Verdict
from app.services.practice import State


class MeOut(BaseModel):
    product_name: str
    base_language: BaseLanguage
    ui_language: BaseLanguage


class MeUpdate(BaseModel):
    base_language: BaseLanguage | None = None
    ui_language: BaseLanguage | None = None


class ExerciseOut(BaseModel):
    """Sent before the answer, so it must not contain the solution."""

    id: str
    before: str
    after: str
    options: list[str]
    translation: str
    state: State


class TopicOut(BaseModel):
    code: str
    name: str
    title: str


class SkillOut(BaseModel):
    code: str
    level: str
    title: str
    exercises: list[ExerciseOut]


class RuleExampleOut(BaseModel):
    """The ending is in brackets: "Piję kaw[ę]."."""

    pl: str
    translation: str


class RulePointOut(BaseModel):
    text: str
    example: RuleExampleOut


class SignalWordOut(BaseModel):
    word: str
    kind: Literal["verb", "preposition"]
    meaning: str
    example: RuleExampleOut
    contrast: RulePointOut | None


class EndingRowOut(BaseModel):
    who: str
    base: str
    form: str
    note: str


class RuleOut(BaseModel):
    name: str
    title: str
    idea: RulePointOut
    when: list[RulePointOut]
    signals: list[SignalWordOut]
    singular: list[EndingRowOut]
    plural: list[EndingRowOut]
    traps: list[RulePointOut]

    @classmethod
    def of(cls, rule: RulePage, language: BaseLanguage) -> Self:
        def example(item: RuleExample) -> RuleExampleOut:
            return RuleExampleOut(pl=item.pl, translation=item.translation.in_language(language))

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
            singular=[row(item) for item in rule.endings.singular],
            plural=[row(item) for item in rule.endings.plural],
            traps=[point(item) for item in rule.traps],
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
