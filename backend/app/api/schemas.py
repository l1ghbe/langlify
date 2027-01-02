"""What the API receives and returns."""

from collections.abc import Mapping
from datetime import date, datetime
from typing import Annotated, Literal, Self, cast

from pydantic import BaseModel, Field, StringConstraints

from app.content import (
    BaseLanguage,
    Comparison,
    EndingRow,
    ExamPage,
    ExamPart,
    ExamPractice,
    ExamPrompt,
    ExamQuestion,
    ExamTask,
    Flag,
    Key,
    KeyPair,
    LanguagePage,
    LetterPage,
    LevelPage,
    PagePhrase,
    RuleExample,
    RulePage,
    RulePoint,
    Sheet,
    StoryAnswer,
    StoryLine,
    TensesPage,
    WordPage,
)
from app.db.models import LearnedLanguage, Level, User
from app.domain.answers import Verdict
from app.services.levels import LevelTry
from app.services.mock_exam import PartState, TestProgress
from app.services.practice import PageKind, State
from app.services.stories import ReadStory


class AppOut(BaseModel):
    product_name: str
    # Whether "Continue with Google" is set up here.
    has_google: bool


Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
# Whether the address exists only a letter can tell, so just the shape is checked.
Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, to_lower=True, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
    ),
]
# Length helps more than rules about signs. The upper limit keeps hashing cheap.
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]
OldPassword = Annotated[str, Field(max_length=128)]


class SignUpIn(BaseModel):
    name: Name
    email: Email
    password: NewPassword
    base_language: BaseLanguage


class SignInIn(BaseModel):
    email: Email
    password: OldPassword


class PasswordIn(BaseModel):
    current: OldPassword
    new: NewPassword


class DeleteIn(BaseModel):
    """The password, or the email if the account has no password."""

    password: OldPassword = ""
    email: Annotated[str, StringConstraints(strip_whitespace=True, to_lower=True)] = ""


class JoinIn(BaseModel):
    password: OldPassword


class MeOut(BaseModel):
    product_name: str
    base_language: BaseLanguage
    ui_language: BaseLanguage
    # None: the user has not chosen what to learn.
    target_language: str | None
    # None: the user has not chosen where to start.
    level: str | None
    exam: str | None
    exam_date: date | None
    name: str
    email: str | None
    # False: signs in only through Google.
    has_password: bool
    created_at: datetime

    @classmethod
    def of(cls, user: User, product_name: str) -> Self:
        return cls(
            product_name=product_name,
            base_language=cast(BaseLanguage, user.base_language),
            ui_language=cast(BaseLanguage, user.ui_language or user.base_language),
            target_language=user.target_language,
            level=user.level,
            exam=user.exam,
            exam_date=user.exam_date,
            name=user.display_name,
            email=user.email,
            has_password=user.password_hash is not None,
            created_at=user.created_at,
        )


class MeUpdate(BaseModel):
    name: Name | None = None
    base_language: BaseLanguage | None = None
    ui_language: BaseLanguage | None = None
    # Another language brings back its own level and goal.
    target_language: str | None = None
    # The language that the page shows. Another tab may have changed it, and then a level would go
    # to the wrong one.
    language: str | None = None
    level: str | None = None
    # Sent as null: no exam is planned. Its date goes with it.
    exam: str | None = None
    # The first day of a session. Sent as null: not decided yet.
    exam_date: date | None = None


class LanguageOut(BaseModel):
    """A language to learn, in both languages of explanations: it is shown before signing in."""

    code: str
    name: str
    title: dict[str, str]
    hello: str
    about: dict[str, str]
    flag: Flag
    fact: dict[str, str]


class LanguageNumberOut(BaseModel):
    value: str
    label: str


class LanguagePlaceOut(BaseModel):
    name: str
    note: str


class FamiliarWordOut(BaseModel):
    word: str
    meaning: str
    note: str


class LanguageMomentOut(BaseModel):
    when: str
    text: str


class LanguageStoryOut(BaseModel):
    title: str
    text: str


class LanguageLinkOut(BaseModel):
    title: str
    url: str


class LanguagePageOut(BaseModel):
    code: str
    name: str
    title: str
    hello: str
    flag: Flag
    lead: str
    numbers: list[LanguageNumberOut]
    places: list[LanguagePlaceOut]
    words: list[FamiliarWordOut]
    history: list[LanguageMomentOut]
    famous: list[LanguageStoryOut]
    links: list[LanguageLinkOut]
    checked_on: date

    @classmethod
    def of(cls, item: LearnedLanguage, language: BaseLanguage) -> Self:
        page = LanguagePage.model_validate(item.page)
        return cls(
            code=item.code,
            name=item.name,
            title=item.title[language],
            hello=item.hello,
            flag=page.flag,
            lead=page.lead.in_language(language),
            numbers=[
                LanguageNumberOut(
                    value=number.value.in_language(language),
                    label=number.label.in_language(language),
                )
                for number in page.numbers
            ],
            places=[
                LanguagePlaceOut(
                    name=place.name.in_language(language), note=place.note.in_language(language)
                )
                for place in page.places
            ],
            words=[
                FamiliarWordOut(
                    word=word.word,
                    meaning=word.meaning.in_language(language),
                    note=word.note.in_language(language),
                )
                for word in page.words
            ],
            history=[
                LanguageMomentOut(
                    when=moment.when.in_language(language), text=moment.text.in_language(language)
                )
                for moment in page.history
            ],
            famous=[
                LanguageStoryOut(
                    title=story.title.in_language(language), text=story.text.in_language(language)
                )
                for story in page.famous
            ],
            links=[
                LanguageLinkOut(title=link.title.in_language(language), url=link.url)
                for link in page.links
            ],
            checked_on=page.checked_on,
        )


class ExerciseOut(BaseModel):
    """Sent before the answer, so it must not contain the solution."""

    id: str
    skill: str
    topic: str
    kind: Literal["ending", "word", "sound", "reply", "order", "correct", "translate", "listen"]
    # ending, word, sound: the phrase around the gap, and what to choose from.
    before: str = ""
    after: str = ""
    options: list[str] = []
    # sound, reply: what is read aloud first.
    say: str | None = None
    # order, listen: the words, mixed.
    tiles: list[str] = []
    # correct: the sentence with one wrong word.
    wrong: str | None = None
    # translate: the words to use.
    hint: str | None = None
    translation: str
    # The translation would answer the question, so it is shown only when the user asks for it.
    is_translation_hidden: bool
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
    # Optional phrases.
    more: int
    more_answered: int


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


class StageOut(BaseModel):
    title: str
    # Codes of parts, in the recommended order.
    parts: list[str]


class LevelOut(BaseModel):
    code: str
    title: str
    about: str
    start: str
    stages: list[StageOut]
    has_page: bool


class SectionOut(BaseModel):
    code: str
    title: str
    about: str
    has_comparison: bool
    has_sheet: bool
    has_tenses: bool
    topics: list[TopicOut]


class ComparedTopicOut(BaseModel):
    code: str
    cue: str


class ComparedFormOut(BaseModel):
    text: str
    translation: str
    note: str | None


class ComparedWordOut(BaseModel):
    word: str
    translation: str
    # In the order of the topics.
    forms: list[ComparedFormOut]


class SheetRowOut(BaseModel):
    code: str
    signals: str
    singular: list[str]
    plural: list[str]
    tip: str


class SheetOut(BaseModel):
    title: str
    about: str
    columns: list[str]
    rows: list[SheetRowOut]

    @classmethod
    def of(cls, sheet: Sheet, language: BaseLanguage) -> Self:
        return cls(
            title=sheet.title.in_language(language),
            about=sheet.about.in_language(language),
            columns=[column.in_language(language) for column in sheet.columns],
            rows=[
                SheetRowOut(
                    code=row.topic,
                    signals=row.signals,
                    singular=row.singular,
                    plural=row.plural,
                    tip=row.tip.in_language(language),
                )
                for row in sheet.rows
            ],
        )


class ComparisonOut(BaseModel):
    title: str
    about: str
    topics: list[ComparedTopicOut]
    words: list[ComparedWordOut]
    sheet: SheetOut | None

    @classmethod
    def of(cls, item: Comparison, language: BaseLanguage) -> Self:
        return cls(
            title=item.title.in_language(language),
            about=item.about.in_language(language),
            sheet=SheetOut.of(item.sheet, language) if item.sheet else None,
            topics=[
                ComparedTopicOut(code=cue.topic, cue=cue.text.in_language(language))
                for cue in item.cues
            ],
            words=[
                ComparedWordOut(
                    word=word.word,
                    translation=word.translation.in_language(language),
                    forms=[
                        ComparedFormOut(
                            text=form.text,
                            translation=form.translation.in_language(language),
                            note=form.note.in_language(language) if form.note else None,
                        )
                        for form in word.forms
                    ],
                )
                for word in item.words
            ],
        )


class PersonOut(BaseModel):
    word: str
    meaning: str


class TenseOut(BaseModel):
    # A topic of the course, if the tense has one.
    topic: str | None
    place: Literal["past", "now", "future", "would"]
    name: str
    title: str
    when: str
    signals: str


class TenseFormsOut(BaseModel):
    # In the order of the persons. Two forms: one for a man and one for a woman.
    forms: list[list[str]]
    text: str
    translation: str


class TenseVerbOut(BaseModel):
    verb: str
    meaning: str
    note: str
    # In the order of the tenses.
    tenses: list[TenseFormsOut]


class TensesOut(BaseModel):
    title: str
    about: str
    persons: list[PersonOut]
    tenses: list[TenseOut]
    verbs: list[TenseVerbOut]

    @classmethod
    def of(cls, page: TensesPage, language: BaseLanguage) -> Self:
        return cls(
            title=page.title.in_language(language),
            about=page.about.in_language(language),
            persons=[
                PersonOut(word=item.word, meaning=item.meaning.in_language(language))
                for item in page.persons
            ],
            tenses=[
                TenseOut(
                    topic=item.topic,
                    place=item.place,
                    name=item.name,
                    title=item.title.in_language(language),
                    when=item.when.in_language(language),
                    signals=item.signals,
                )
                for item in page.tenses
            ],
            verbs=[
                TenseVerbOut(
                    verb=verb.verb,
                    meaning=verb.meaning.in_language(language),
                    note=verb.note.in_language(language),
                    tenses=[
                        TenseFormsOut(
                            forms=item.forms,
                            text=item.example.text,
                            translation=item.example.translation.in_language(language),
                        )
                        for item in verb.tenses
                    ],
                )
                for verb in page.verbs
            ],
        )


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
    # Ids of the mock tests.
    tests: list[str]


class StoryCardOut(BaseModel):
    code: str
    level: str
    title: str
    about: str
    step: int
    total: int
    is_completed: bool

    @classmethod
    def of(cls, item: ReadStory, language: BaseLanguage) -> Self:
        return cls(
            code=item.story.story,
            level=item.story.level,
            title=item.story.title.in_language(language),
            about=item.story.about.in_language(language),
            step=item.step,
            total=len(item.story.steps),
            is_completed=item.is_completed,
        )


class StoryStepOut(BaseModel):
    kind: Literal["line", "answer"]
    speaker: str | None = None
    # None: the user has not answered yet.
    text: str | None
    translation: str
    # Only for an answer.
    prompt: str | None = None
    before: str = ""
    after: str = ""
    options: list[str] = []

    @classmethod
    def of(cls, step: StoryLine | StoryAnswer, is_behind: bool, language: BaseLanguage) -> Self:
        translation = step.translation.in_language(language)
        if isinstance(step, StoryLine):
            return cls(
                kind=step.kind, speaker=step.speaker, text=step.text, translation=translation
            )
        return cls(
            kind=step.kind,
            text=step.text if is_behind else None,
            translation=translation,
            prompt=step.prompt.in_language(language),
            before=step.before,
            after=step.after,
            options=step.options,
        )


class StoryOut(StoryCardOut):
    steps: list[StoryStepOut]

    @classmethod
    def of(cls, item: ReadStory, language: BaseLanguage) -> Self:
        card = StoryCardOut.of(item, language)
        return cls(
            **card.model_dump(),
            steps=[
                StoryStepOut.of(step, number < item.step, language)
                for number, step in enumerate(item.story.steps)
            ],
        )


class StoryAnswerIn(BaseModel):
    answer: str = Field(max_length=200)


class StoryAnswerOut(BaseModel):
    verdict: Verdict
    # The whole phrase as it should be.
    text: str
    why: str


class StoryStepIn(BaseModel):
    step: int = Field(ge=0)


class FoundKeyOut(BaseModel):
    """What is told only after a guess."""

    sign: str
    title: str
    answer: str
    rule: str
    limit: str
    exceptions: list[KeyPair]
    opens: list[KeyPair]

    @classmethod
    def of(cls, key: Key) -> Self:
        return cls(
            sign=key.sign,
            title=key.title,
            answer=key.guess.answer,
            rule=key.rule,
            limit=key.limit,
            exceptions=key.exceptions,
            opens=key.opens,
        )


class KeyOut(BaseModel):
    code: str
    pairs: list[KeyPair]
    word: str
    options: list[str]
    found: FoundKeyOut | None

    @classmethod
    def of(cls, key: Key, is_found: bool) -> Self:
        return cls(
            code=key.code,
            pairs=key.pairs,
            word=key.guess.word,
            options=key.guess.options,
            found=FoundKeyOut.of(key) if is_found else None,
        )


class KeyGuessIn(BaseModel):
    answer: str = Field(max_length=200)


class KeyGuessOut(BaseModel):
    is_right: bool
    found: FoundKeyOut


class KeysProgressOut(BaseModel):
    found: int
    total: int


class CheckpointOut(BaseModel):
    kind: Literal["test", "again", "exam", "next"]
    level: str


class HookOut(BaseModel):
    """A word that is easy to remember, because Russian or English has a relative of it."""

    word: str
    meaning: str
    note: str
    # The part of a topic that has this word.
    code: str


class GlossaryWordOut(BaseModel):
    meaning: str
    base: str | None


class PlanTopicOut(BaseModel):
    topic: str
    name: str
    level: str
    # The address of a part names its level only when the topic has several parts.
    has_parts: bool
    is_started: bool
    left: int


class LanguagePlanOut(BaseModel):
    """What to do today in one language."""

    language: str
    level: str | None
    done: int
    due: int
    due_now: int
    due_topics: list[str]
    next_topic: PlanTopicOut | None
    is_level_done: bool
    # Nothing waits, and about ten minutes are behind.
    is_enough: bool


class HomeOut(BaseModel):
    language: str
    letters: str
    # Every word in a phrase can be pressed to see what it means.
    has_glossary: bool
    due: int
    # How many of them one repetition has.
    due_now: int
    # Every topic of the level is done: the test, or the next level.
    checkpoint: CheckpointOut | None
    next_topic: NextTopicOut | None
    levels: list[LevelOut]
    exams: list[ExamOut]
    sections: list[SectionOut]
    stories: list[StoryCardOut]
    keys: KeysProgressOut
    hook: HookOut | None
    # Every language with answers. The open one is the first.
    plan: list[LanguagePlanOut]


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


class TableRowOut(BaseModel):
    who: str
    base: str | None
    form: str
    note: str | None


class RuleTableOut(BaseModel):
    title: str
    note: str | None
    rows: list[TableRowOut]


class PagePhraseOut(BaseModel):
    text: str
    translation: str
    note: str | None

    @classmethod
    def of(cls, item: PagePhrase, language: BaseLanguage) -> Self:
        return cls(
            text=item.text,
            translation=item.translation.in_language(language),
            note=item.note.in_language(language) if item.note else None,
        )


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
    # Anything else: numbers, hours, what changes next to a noun.
    tables: list[RuleTableOut]
    traps: list[RulePointOut]
    phrases: list[PagePhraseOut]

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
            tables=[
                RuleTableOut(
                    title=table.title.in_language(language),
                    note=table.note.in_language(language) if table.note else None,
                    rows=[
                        TableRowOut(
                            who=row.who.in_language(language),
                            base=row.base,
                            form=row.form,
                            note=row.note.in_language(language) if row.note else None,
                        )
                        for row in table.rows
                    ],
                )
                for table in rule.tables
            ],
            traps=[point(item) for item in rule.traps],
            phrases=[PagePhraseOut.of(item, language) for item in rule.phrases],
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
    phrases: list[PagePhraseOut]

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
            phrases=[PagePhraseOut.of(item, language) for item in page.phrases],
        )


class LetterOut(BaseModel):
    sign: str
    sound: str
    example: ExampleOut
    note: str | None


class LetterGroupOut(BaseModel):
    title: str
    about: str | None
    letters: list[LetterOut]


class LetterPageOut(BaseModel):
    kind: Literal["letters"] = "letters"
    name: str
    title: str
    about: str
    groups: list[LetterGroupOut]
    phrases: list[PagePhraseOut]

    @classmethod
    def of(cls, page: LetterPage, language: BaseLanguage) -> Self:
        return cls(
            name=page.name,
            title=page.title.in_language(language),
            about=page.about.in_language(language),
            groups=[
                LetterGroupOut(
                    title=group.title.in_language(language),
                    about=group.about.in_language(language) if group.about else None,
                    letters=[
                        LetterOut(
                            sign=item.sign,
                            sound=item.sound.in_language(language),
                            example=ExampleOut(
                                text=item.example.text,
                                translation=item.example.translation.in_language(language),
                            ),
                            note=item.note.in_language(language) if item.note else None,
                        )
                        for item in group.letters
                    ],
                )
                for group in page.groups
            ],
            phrases=[PagePhraseOut.of(item, language) for item in page.phrases],
        )


class AttemptIn(BaseModel):
    # Empty: a word without an ending can be the right form, as in "il répond".
    answer: str = Field(max_length=200, pattern=r"^[^\x00]*$")


class ReportIn(BaseModel):
    exercise_id: str = Field(max_length=100)
    comment: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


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
    # A situation, in the language that the user knows.
    prompt: str | None
    # Empty: the answer is typed.
    options: list[str]


class ExamTaskOut(BaseModel):
    id: str
    title: str
    lines: list[ExamLineOut]
    questions: list[ExamQuestionOut]

    @classmethod
    def of(cls, task: ExamTask, language: BaseLanguage) -> Self:
        return cls(
            id=task.id,
            title=task.title.in_language(language),
            lines=[ExamLineOut(speaker=x.speaker, text=x.text) for x in task.lines],
            questions=[
                ExamQuestionOut(
                    id=x.id,
                    text=x.text,
                    prompt=x.prompt.in_language(language) if x.prompt else None,
                    options=x.options,
                )
                for x in task.questions
            ],
        )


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

    @classmethod
    def of(
        cls, prompt: ExamPrompt, drafts: Mapping[str, ExamDraft], language: BaseLanguage
    ) -> Self:
        return cls(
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
            tasks=[ExamTaskOut.of(task, language) for task in practice.tasks],
            prompts=[ExamPromptOut.of(item, drafts, language) for item in practice.prompts],
        )


class ExamAnswersIn(BaseModel):
    # The id of a question and the chosen option.
    answers: dict[str, str]


class ExamAnswerOut(BaseModel):
    id: str
    is_right: bool
    answer: str
    why: str

    @classmethod
    def of(cls, key: str, question: ExamQuestion, answer: str, language: BaseLanguage) -> Self:
        return cls(
            id=key,
            is_right=question.is_right(answer),
            answer=question.answer,
            why=question.why.in_language(language),
        )


class TestAnswersIn(BaseModel):
    # The task and the question, "notices/a", and the answer. A question may be left out.
    answers: dict[str, Annotated[str, Field(max_length=200)]]
    # The user has finished this part before the time was over.
    is_finished: bool


class TestPartOut(BaseModel):
    code: str
    title: str
    minutes: int
    questions: int
    state: PartState
    # Counted here: the clock of the device can be wrong.
    seconds_left: int | None
    # Tasks are sent only when their time has started.
    tasks: list[ExamTaskOut]
    answers: dict[str, str]
    # Only after the whole test: until then nothing tells how it goes.
    right: int | None
    results: list[ExamAnswerOut]


class TestTryOut(BaseModel):
    started_at: datetime
    # Right answers by the code of a part.
    right: dict[str, int]


class ExamTestOut(BaseModel):
    title: str
    pass_percent: int
    # As long as the state exam. A shorter one says that it is shorter.
    is_full: bool
    is_started: bool
    is_finished: bool
    parts: list[TestPartOut]
    earlier: list[TestTryOut]

    @classmethod
    def of(
        cls,
        title: str,
        latest: TestProgress,
        earlier: list[TestProgress],
        now: datetime,
        language: BaseLanguage,
    ) -> Self:
        titles = {part.code: part.title.in_language(language) for part in latest.page.parts}
        done = latest.is_finished
        return cls(
            title=title,
            pass_percent=latest.page.pass_percent,
            is_full=all(
                item.part.minutes >= real.minutes
                for item in latest.parts
                for real in latest.page.parts
                if real.code == item.part.part
            ),
            is_started=latest.started_at is not None,
            is_finished=done,
            parts=[
                TestPartOut(
                    code=item.part.part,
                    title=titles[item.part.part],
                    minutes=item.part.minutes,
                    questions=len(item.part.questions),
                    state=item.state,
                    seconds_left=max(0, round((item.ends_at - now).total_seconds()))
                    if item.ends_at
                    else None,
                    tasks=[ExamTaskOut.of(task, language) for task in item.part.tasks]
                    if done or item.state is PartState.RUNNING
                    else [],
                    answers=item.answers,
                    right=item.right if done else None,
                    results=[
                        ExamAnswerOut.of(key, question, item.answers.get(key, ""), language)
                        for key, question in item.part.questions.items()
                    ]
                    if done
                    else [],
                )
                for item in latest.parts
            ],
            earlier=[
                TestTryOut(
                    started_at=item.started_at,
                    right={part.part.part: part.right for part in item.parts},
                )
                for item in earlier
                if item.started_at
            ],
        )


class LevelAnswersIn(BaseModel):
    # By the code of a part: the task and the question, "cafe/a", and the answer.
    answers: dict[str, dict[str, Annotated[str, Field(max_length=200)]]]


class LevelAbilityOut(BaseModel):
    text: str
    example: str
    topics: list[str]
    stories: list[str]


class LevelGroupOut(BaseModel):
    title: str
    items: list[LevelAbilityOut]


class LevelAreaOut(BaseModel):
    code: str
    title: str
    is_heard: bool
    questions: int
    tasks: list[ExamTaskOut]


class LevelAreaResultOut(BaseModel):
    code: str
    right: int
    answers: dict[str, str]
    results: list[ExamAnswerOut]


class LevelTryOut(BaseModel):
    taken_at: datetime
    areas: list[LevelAreaResultOut]
    # Codes of topics.
    to_repeat: list[str]


class LevelPageOut(BaseModel):
    code: str
    title: str
    about: str
    beyond: str
    pass_percent: int
    groups: list[LevelGroupOut]
    links: list[ExamLinkOut]
    # Empty: there is no test of its own.
    areas: list[LevelAreaOut]
    latest: LevelTryOut | None
    prompts: list[ExamPromptOut]

    @classmethod
    def of(
        cls,
        level: Level,
        page: LevelPage,
        latest: LevelTry | None,
        drafts: Mapping[str, ExamDraft],
        language: BaseLanguage,
    ) -> Self:
        return cls(
            code=level.code,
            title=level.title[language],
            about=page.about.in_language(language),
            beyond=page.beyond.in_language(language),
            pass_percent=page.pass_percent,
            groups=[
                LevelGroupOut(
                    title=group.title.in_language(language),
                    items=[
                        LevelAbilityOut(
                            text=item.text.in_language(language),
                            example=item.example,
                            topics=item.topics,
                            stories=item.stories,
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
            prompts=[ExamPromptOut.of(item, drafts, language) for item in page.prompts],
            areas=[
                LevelAreaOut(
                    code=area.code,
                    title=area.title.in_language(language),
                    is_heard=area.is_heard,
                    questions=len(area.questions),
                    tasks=[ExamTaskOut.of(task, language) for task in area.tasks],
                )
                for area in page.areas
            ],
            latest=LevelTryOut(
                taken_at=latest.taken_at,
                areas=[
                    LevelAreaResultOut(
                        code=item.area.code,
                        right=item.right,
                        answers=item.answers,
                        results=[
                            ExamAnswerOut.of(key, question, item.answers.get(key, ""), language)
                            for key, question in item.area.questions.items()
                        ],
                    )
                    for item in latest.areas
                ],
                to_repeat=latest.to_repeat,
            )
            if latest
            else None,
        )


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
