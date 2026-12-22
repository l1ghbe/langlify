"""What the API receives and returns."""

from collections.abc import Mapping
from datetime import date
from typing import Literal, Self

from pydantic import BaseModel, Field

from app.content import (
    BaseLanguage,
    EndingRow,
    ExamPage,
    ExamPart,
    ExamPractice,
    RuleExample,
    RulePage,
    RulePoint,
    WordPage,
)
from app.domain.answers import Verdict
from app.services.practice import State


class MeOut(BaseModel):
    product_name: str
    base_language: BaseLanguage
    ui_language: BaseLanguage
    # None: the user has not chosen where to start.
    level: str | None
    exam: str | None
    exam_date: date | None


class MeUpdate(BaseModel):
    base_language: BaseLanguage | None = None
    ui_language: BaseLanguage | None = None
    level: str | None = None
    # Sent as null: no exam is planned. Its date goes with it.
    exam: str | None = None
    # The first day of a session. Sent as null: not decided yet.
    exam_date: date | None = None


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
    # Codes of the parts that can be practised. Each has a screen.
    practice: list[str]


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


class RuleOut(BaseModel):
    kind: Literal["rule"] = "rule"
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
            singular=[row(item) for item in rule.endings.singular],
            plural=[row(item) for item in rule.endings.plural],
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


class ExamSessionOut(BaseModel):
    first: date
    last: date


class ExamPartOut(BaseModel):
    code: str
    name: str
    title: str
    minutes: int
    points: int
    about: str
    # There are tasks to practise with.
    has_practice: bool


class ExamItemOut(BaseModel):
    """Progress is not here: the app already has it for every topic."""

    topic: str | None
    title: str | None
    example: str | None
    topics: list[str]


class ExamGroupOut(BaseModel):
    title: str
    items: list[ExamItemOut]


class ExamLinkOut(BaseModel):
    title: str
    url: str


class ExamLineOut(BaseModel):
    speaker: str | None
    text: str


class ExamQuestionOut(BaseModel):
    """Sent before the answer, so it must not contain the solution."""

    id: str
    text: str
    options: list[str]


class ExamTaskOut(BaseModel):
    id: str
    title: str
    lines: list[ExamLineOut]
    questions: list[ExamQuestionOut]


class ExamPhraseOut(BaseModel):
    text: str
    translation: str


class ExamDraft(BaseModel):
    text: str = Field(max_length=10_000)
    # Numbers of the ticked points of the checklist.
    checked: list[int] = Field(max_length=50)


class ExamPromptOut(BaseModel):
    id: str
    title: str
    minutes: int
    words: int | None
    task: str
    points: list[str]
    phrases: list[ExamPhraseOut]
    checklist: list[str]
    # Not a secret: there is no single right answer.
    sample: list[str]
    draft: ExamDraft


class ExamPracticeOut(BaseModel):
    code: str
    name: str
    title: str
    how: list[str]
    tasks: list[ExamTaskOut]
    prompts: list[ExamPromptOut]

    @classmethod
    def of(
        cls,
        part: ExamPart,
        practice: ExamPractice,
        drafts: Mapping[str, ExamDraft],
        language: BaseLanguage,
    ) -> Self:
        return cls(
            code=part.code,
            name=part.name,
            title=part.title.in_language(language),
            how=[text.in_language(language) for text in practice.how],
            tasks=[
                ExamTaskOut(
                    id=task.id,
                    title=task.title.in_language(language),
                    lines=[ExamLineOut(speaker=x.speaker, text=x.text) for x in task.lines],
                    questions=[
                        ExamQuestionOut(id=x.id, text=x.text, options=x.options)
                        for x in task.questions
                    ],
                )
                for task in practice.tasks
            ],
            prompts=[
                ExamPromptOut(
                    id=prompt.id,
                    title=prompt.title.in_language(language),
                    minutes=prompt.minutes,
                    words=prompt.words,
                    task=prompt.task,
                    points=prompt.points,
                    phrases=[
                        ExamPhraseOut(text=x.text, translation=x.translation.in_language(language))
                        for x in prompt.phrases
                    ],
                    checklist=[text.in_language(language) for text in prompt.checklist],
                    sample=prompt.sample,
                    draft=drafts.get(prompt.id, ExamDraft(text="", checked=[])),
                )
                for prompt in practice.prompts
            ],
        )


class ExamAnswersIn(BaseModel):
    # The id of a question and the chosen option.
    answers: dict[str, str]


class ExamAnswerOut(BaseModel):
    id: str
    is_right: bool
    answer: str
    why: str


class ExamPageOut(BaseModel):
    title: str
    about: str
    checked_on: date
    notice: str | None
    written_minutes: int
    oral_minutes: int
    pass_percent: int
    sessions: list[ExamSessionOut]
    parts: list[ExamPartOut]
    groups: list[ExamGroupOut]
    links: list[ExamLinkOut]

    @classmethod
    def of(cls, title: str, page: ExamPage, language: BaseLanguage) -> Self:
        return cls(
            title=title,
            about=page.about.in_language(language),
            checked_on=page.checked_on,
            notice=page.notice.in_language(language) if page.notice else None,
            written_minutes=page.written_minutes,
            oral_minutes=page.oral_minutes,
            pass_percent=page.pass_percent,
            sessions=[ExamSessionOut(first=item.first, last=item.last) for item in page.sessions],
            parts=[
                ExamPartOut(
                    code=part.code,
                    name=part.name,
                    title=part.title.in_language(language),
                    minutes=part.minutes,
                    points=part.points,
                    about=part.about.in_language(language),
                    has_practice=part.code in {item.part for item in page.practice},
                )
                for part in page.parts
            ],
            groups=[
                ExamGroupOut(
                    title=group.title.in_language(language),
                    items=[
                        ExamItemOut(
                            topic=item.topic,
                            title=item.title.in_language(language) if item.title else None,
                            example=item.example,
                            topics=item.topics,
                        )
                        for item in group.items
                    ],
                )
                for group in page.groups
            ],
            links=[
                ExamLinkOut(title=link.title.in_language(language), url=link.url)
                for link in page.links
            ],
        )
