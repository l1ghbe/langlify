"""Course content: reads JSON files, validates them and copies them into the database."""

import re
from collections.abc import Sequence
from datetime import date
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from typing import Annotated, Any, Literal, NamedTuple, Self

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, model_validator
from sqlalchemy import delete, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import (
    Exam,
    Exercise,
    LanguageKey,
    LearnedLanguage,
    Level,
    Rule,
    Section,
    Skill,
    Story,
    Topic,
)
from app.db.session import get_engine
from app.domain.answers import Verdict, check_answer, check_sentence, words_of

BaseLanguage = Literal["ru", "en"]
Check = Literal["dictionary", "sources", "second_reading"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


def _has_repeats(items: list[str]) -> bool:
    return len(set(items)) != len(items)


class LocalizedText(StrictModel):
    """The same thought, written separately for each language of explanations."""

    ru: str = Field(min_length=1)
    en: str = Field(min_length=1)

    def in_language(self, language: BaseLanguage) -> str:
        return self.ru if language == "ru" else self.en


class ChoiceExercise(StrictModel):
    """Choose what is missing: an ending ("Poproszę kaw" + "ę") or a word ("Poproszę " + "kawę").

    sound: choose how something is written or read, for the first steps ("" + "rz" + "eka").
    reply: somebody says `say`, and the options are whole answers to it.
    """

    id: str
    kind: Literal["ending", "word", "sound", "reply"]
    before: str
    after: str
    options: list[str] = Field(min_length=2)
    # The first one is shown. A word that is typed may be another right one: "ponieważ" for "bo".
    accepted: list[str] = Field(min_length=1)
    # One or many. Only the dictionary check needs it.
    number: Literal["sg", "pl"] = "sg"
    # What the right form of a verb is: "past:sg:f:1". Only the dictionary check needs it.
    form: str | None = None
    translation: LocalizedText
    reason: LocalizedText
    mistakes: dict[str, LocalizedText] = {}
    # sound: what can be heard before the answer. The question has to make sense without it.
    # reply: what the other person says. It can be read as well.
    say: str | None = None
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def options_make_sense(self) -> Self:
        if len(set(self.options)) != len(self.options):
            raise ValueError(f"{self.id}: options repeat")
        shown = set(self.accepted[:1] if self.kind == "word" else self.accepted)
        if not shown <= set(self.options):
            raise ValueError(f"{self.id}: an accepted ending is missing from the options")
        if set(self.mistakes) != set(self.options) - set(self.accepted):
            raise ValueError(f"{self.id}: every wrong option needs its own explanation")
        if self.say and self.kind not in ("sound", "reply"):
            raise ValueError(f"{self.id}: only a sound or a reply starts with something to hear")
        if self.kind == "reply" and (not self.say or self.before or self.after):
            raise ValueError(f"{self.id}: a reply needs what was said, and nothing around it")
        return self

    @property
    def solution(self) -> str:
        return f"{self.before}{self.accepted[0]}{self.after}"


class SentenceExercise(StrictModel):
    """The whole sentence is the answer. Harder than a choice, so these come last in a topic.

    order: put the words together; correct: find the wrong word and replace it; translate;
    listen: hear the sentence and put it together.
    """

    id: str
    kind: Literal["order", "correct", "translate", "listen"]
    # The first one is shown. The others are different orders or words that are right as well.
    accepted: list[str] = Field(min_length=1)
    # order, listen: words that do not belong to the sentence.
    extra: list[str] = []
    # correct: the sentence with one wrong word.
    wrong: str | None = None
    # translate: the words to use, in the form that a dictionary has.
    hint: str | None = None
    translation: LocalizedText
    reason: LocalizedText
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def task_makes_sense(self) -> Self:
        if (self.wrong is not None) != (self.kind == "correct"):
            raise ValueError(f"{self.id}: only a sentence to correct has a wrong word")
        if (self.hint is not None) != (self.kind == "translate"):
            raise ValueError(f"{self.id}: only a translation has a hint")
        if self.wrong is not None:
            if check_sentence(self.wrong, self.accepted) is Verdict.CORRECT:
                raise ValueError(f"{self.id}: the wrong sentence is right")
            pairs = zip(self.wrong.split(), self.accepted[0].split(), strict=True)
            if sum(shown != right for shown, right in pairs) != 1:
                raise ValueError(f"{self.id}: exactly one word has to be wrong")
        if self.kind == "listen" and len(self.accepted) != 1:
            raise ValueError(f"{self.id}: only one sentence can be heard")
        if self.has_tiles:
            tiles = [word.lower() for word in self.tiles]
            for sentence in self.accepted:
                if not {word.lower() for word in words_of(sentence)} <= set(tiles):
                    raise ValueError(f"{self.id}: no words for {sentence!r}")
        elif self.extra:
            raise ValueError(f"{self.id}: only words to order can have extra ones")
        return self

    def check(self, answer: str) -> Verdict:
        verdict = check_sentence(answer, self.accepted)
        # The mistake to find can be the mark itself: "główna" for "główną".
        if self.wrong is not None and check_sentence(answer, [self.wrong]) is Verdict.CORRECT:
            return Verdict.WRONG
        # A tile is picked, not typed: "kawa" there is another form, not a forgotten mark.
        if self.has_tiles and verdict is Verdict.MISSING_MARKS:
            return Verdict.WRONG
        if self.kind == "correct" and verdict is Verdict.WRONG:
            return self._check_word_elsewhere(answer)
        return verdict

    def _check_word_elsewhere(self, answer: str) -> Verdict:
        """The right word was written in place of another one. It is the form that is learned here,
        so the word is checked where it belongs."""
        shown, right, given = (
            words_of(text) for text in (self.wrong or "", self.accepted[0], answer)
        )
        if len(given) != len(shown):
            return Verdict.WRONG
        written = [new for old, new in zip(shown, given, strict=True) if old != new]
        if len(written) != 1:
            return Verdict.WRONG
        pairs = zip(shown, right, strict=True)
        fixed = [word if word == form else written[0] for word, form in pairs]
        return check_sentence(" ".join(fixed), self.accepted)

    @property
    def has_tiles(self) -> bool:
        return self.kind in ("order", "listen")

    @property
    def tiles(self) -> list[str]:
        """The words in an order that is always the same and tells nothing."""
        if not self.has_tiles:
            return []
        first, *rest = words_of(self.accepted[0])
        # A capital letter would show where the sentence starts.
        words = [first.lower(), *rest, *self.extra]
        right = {tuple(word.lower() for word in words_of(text)) for text in self.accepted}
        for attempt in range(100):
            keys = [sha256(f"{self.id}:{attempt}:{i}".encode()).digest() for i in range(len(words))]
            mixed = [word for _, word in sorted(zip(keys, words, strict=True))]
            shown = [word.lower() for word in mixed]
            if not any(tuple(shown[: len(text)]) == text for text in right):
                return mixed
        raise ValueError(f"{self.id}: these words cannot be mixed")

    @property
    def solution(self) -> str:
        return self.accepted[0]


AnyExercise = Annotated[ChoiceExercise | SentenceExercise, Field(discriminator="kind")]
_any_exercise: TypeAdapter[ChoiceExercise | SentenceExercise] = TypeAdapter(AnyExercise)


def read_exercise(payload: dict[str, Any]) -> ChoiceExercise | SentenceExercise:
    return _any_exercise.validate_python(payload)


class SkillFile(StrictModel):
    skill: str
    sources: list[str]
    exercises: list[AnyExercise] = Field(min_length=1)

    @property
    def choices(self) -> list[ChoiceExercise]:
        return [item for item in self.exercises if isinstance(item, ChoiceExercise)]

    @property
    def sentences(self) -> list[SentenceExercise]:
        return [item for item in self.exercises if isinstance(item, SentenceExercise)]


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


class Person(StrictModel):
    """Who does it: "ja". The past tense also needs the gender, and a request has fewer persons."""

    word: str
    meaning: LocalizedText
    # For the dictionary check: "present:sg:1".
    form: str


class VerbForms(StrictModel):
    """One model verb. Other verbs of the same kind are named in the note."""

    # Or a pair of verbs: "robić, zrobić".
    verb: str
    meaning: LocalizedText
    note: LocalizedText
    forms: list[MarkedText] = Field(min_length=1)


class Conjugation(StrictModel):
    # Every verb has its forms in the same order.
    persons: list[Person] = Field(min_length=1)
    verbs: list[VerbForms] = Field(min_length=1)

    @model_validator(mode="after")
    def every_person_has_a_form(self) -> Self:
        for verb in self.verbs:
            if len(verb.forms) != len(self.persons):
                raise ValueError(f"{verb.verb}: every person needs one form")
        return self


class TableRow(StrictModel):
    who: LocalizedText
    # What the form is made from: "piąta" for "o piąt[ej]".
    base: str | None = None
    # The part to notice is in brackets, if there is one.
    form: str = Field(pattern=r"^[^\[\]]*(\[[^\[\]]*\][^\[\]]*)*$")
    note: LocalizedText | None = None


class RuleTable(StrictModel):
    """Any other table: the hours, the months, the numbers from 11 to 19."""

    title: LocalizedText
    note: LocalizedText | None = None
    rows: list[TableRow] = Field(min_length=2)


class PagePhrase(StrictModel):
    """Something to say in life, ready to use. It shows the topic at work after the page is read."""

    text: str = Field(min_length=1)
    translation: LocalizedText
    # What else to know about it: when it is said, or what a word in it means.
    note: LocalizedText | None = None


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
    # What changes: a noun by gender and number, or a verb by person.
    endings: EndingTables | None = None
    # Several when verbs are shown with different persons: one in full, the others in short.
    conjugations: list[Conjugation] = []
    # For topics that are neither nouns by gender nor verbs by person.
    tables: list[RuleTable] = []
    traps: list[RulePoint] = Field(min_length=1)
    phrases: list[PagePhrase] = []
    sources: list[str] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def has_tables(self) -> Self:
        """Other tables may stand next to either: "tę nową kawę" next to "kawę"."""
        if self.endings and self.conjugations:
            raise ValueError(f"{self.skill}: endings of nouns and of verbs need two topics")
        if not (self.endings or self.conjugations or self.tables):
            raise ValueError(f"{self.skill}: a rule needs endings, conjugations or tables")
        return self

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
    # The note ties the word to a word of another language. The home screen shows such notes.
    hook: bool = False

    @model_validator(mode="after")
    def _hook_is_a_note(self) -> Self:
        if self.hook and self.note is None:
            raise ValueError(f"{self.word}: a hook needs a note")
        return self


class WordPage(StrictModel):
    """The page of a word topic. The parts are described in SPEC, "Word topics"."""

    kind: Literal["words"]
    skill: str
    name: str
    title: LocalizedText
    about: LocalizedText
    words: list[Word] = Field(min_length=1)
    phrases: list[PagePhrase] = []
    sources: list[str] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False


class Letter(StrictModel):
    """A letter, letters that make one sound, or a whole word to read."""

    # "Ą ą", "sz", "chleb".
    sign: str = Field(min_length=1, max_length=14)
    sound: LocalizedText
    example: Example
    note: LocalizedText | None = None


class LetterGroup(StrictModel):
    title: LocalizedText
    about: LocalizedText | None = None
    letters: list[Letter] = Field(min_length=1)


class LetterPage(StrictModel):
    """How to read. The parts are described in SPEC, "The first steps"."""

    kind: Literal["letters"]
    skill: str
    name: str
    title: LocalizedText
    about: LocalizedText
    groups: list[LetterGroup] = Field(min_length=1)
    phrases: list[PagePhrase] = []
    sources: list[str] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False


# What a topic has to read before its exercises.
type Page = RulePage | WordPage | LetterPage


class TopicPart(StrictModel):
    """A topic at one level: one page and its exercises."""

    code: str
    level: str
    # What this part is about. Needed only to tell the parts of one topic apart.
    title: LocalizedText | None = None


class CourseTopic(StrictModel):
    code: str
    # In the language itself: "biernik".
    name: str
    title: LocalizedText
    example: Example
    # In the order of levels.
    parts: list[TopicPart] = Field(min_length=1)

    @model_validator(mode="after")
    def parts_can_be_told_apart(self) -> Self:
        if len(self.parts) > 1 and not all(part.title for part in self.parts):
            raise ValueError(f"{self.code}: every part of a topic with several needs a title")
        if _has_repeats([part.level for part in self.parts]):
            raise ValueError(f"{self.code}: only one part for each level")
        return self


class CourseStage(StrictModel):
    """A few parts that together let the user do one thing, for example order in a café."""

    title: LocalizedText
    # Codes of topic parts, in the recommended order.
    parts: list[str] = Field(min_length=1)


class CourseLevel(StrictModel):
    """A step of the roadmap."""

    code: str
    title: LocalizedText
    # What the user will be able to do.
    about: LocalizedText
    # The answer to "Where do you start?" that opens this level.
    start: LocalizedText
    stages: list[CourseStage] = Field(min_length=1)

    @property
    def parts(self) -> list[str]:
        return [part for stage in self.stages for part in stage.parts]


class CourseExam(StrictModel):
    """A goal, not a level: somebody can prepare for it from any level below."""

    code: str
    level: str
    title: LocalizedText
    start: LocalizedText


class ExamSession(StrictModel):
    """One of the official dates. An exam can take two days."""

    first: date
    last: date


class ExamPart(StrictModel):
    code: str
    # In the language itself, as on the exam paper.
    name: str
    title: LocalizedText
    minutes: int = Field(gt=0)
    points: int = Field(gt=0)
    about: LocalizedText


class ExamItem(StrictModel):
    """Something to know: a topic of the app, or a title if there is no such topic."""

    topic: str | None = None
    title: LocalizedText | None = None
    # Only with a title: what it looks like, and topics that cover a part of it.
    example: str | None = None
    topics: list[str] = []

    @model_validator(mode="after")
    def is_a_topic_or_a_title(self) -> Self:
        if (self.topic is None) == (self.title is None):
            raise ValueError("an exam item is either a topic or a title")
        if self.topic and (self.example or self.topics):
            raise ValueError(f"{self.topic}: the example comes from the topic itself")
        return self

    @property
    def all_topics(self) -> list[str]:
        return [self.topic] if self.topic else self.topics


class ExamGroup(StrictModel):
    title: LocalizedText
    items: list[ExamItem] = Field(min_length=1)


class ExamLink(StrictModel):
    title: LocalizedText
    url: str = Field(pattern="^https://")


class ExamLine(StrictModel):
    """A paragraph, or what one person says."""

    speaker: str | None
    text: str


class ExamQuestion(StrictModel):
    id: str
    # In the language itself. Empty if the prompt says everything.
    text: str = ""
    # A situation in the language that the user knows.
    prompt: LocalizedText | None = None
    # Empty: the answer is typed.
    options: list[str]
    answer: str
    # Other right answers. Only for a typed one.
    also: list[str] = []
    # Why it is right, with the words of the text that show it.
    why: LocalizedText
    # The topic of the app to open after a mistake, if there is one.
    topic: str | None = None

    @model_validator(mode="after")
    def answer_is_an_option(self) -> Self:
        if not self.text and not self.prompt:
            raise ValueError(f"{self.id}: nothing is asked")
        if self.options and (self.answer not in self.options or _has_repeats(self.options)):
            raise ValueError(f"{self.id}: the answer must be one of different options")
        if len(self.options) == 1 or (self.options and self.also):
            raise ValueError(f"{self.id}: either several options, or a typed answer")
        return self

    def is_right(self, answer: str) -> bool:
        return check_answer(answer, [self.answer, *self.also], self.options).is_correct


class ExamTask(StrictModel):
    """One text, to read or to listen to, with its questions."""

    id: str
    title: LocalizedText
    lines: list[ExamLine] = Field(min_length=1)
    questions: list[ExamQuestion] = Field(min_length=1)

    @model_validator(mode="after")
    def questions_differ(self) -> Self:
        if _has_repeats([question.id for question in self.questions]):
            raise ValueError(f"{self.id}: ids of questions repeat")
        return self


class ExamPhrase(StrictModel):
    text: str
    translation: LocalizedText


class ExamPrompt(StrictModel):
    """Something to write or to say. The user compares it with the checklist and the sample."""

    id: str
    title: LocalizedText
    minutes: int = Field(gt=0)
    # The shortest good length. None: it is said, not written.
    words: int | None
    # In the language itself, as on the exam paper.
    task: str
    points: list[str] = Field(min_length=1)
    phrases: list[ExamPhrase]
    checklist: list[LocalizedText] = Field(min_length=1)
    # One possible answer, by paragraphs.
    sample: list[str] = Field(min_length=1)


class ExamPractice(StrictModel):
    """Our own tasks for one part. Official tasks are never copied."""

    exam: str
    part: str
    # How to approach this part.
    how: list[LocalizedText] = Field(min_length=1)
    # Either texts with questions, or prompts.
    tasks: list[ExamTask] = []
    prompts: list[ExamPrompt] = []
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def tasks_differ(self) -> Self:
        if bool(self.tasks) == bool(self.prompts):
            raise ValueError(f"{self.part}: either tasks or prompts")
        if _has_repeats([task.id for task in self.tasks] + [item.id for item in self.prompts]):
            raise ValueError(f"{self.part}: ids repeat")
        return self


class ExamTestPart(StrictModel):
    part: str
    # Our tasks are fewer than at the exam, so the time is shorter too.
    minutes: int = Field(gt=0)
    tasks: list[ExamTask] = Field(min_length=1)

    @property
    def questions(self) -> dict[str, ExamQuestion]:
        """Every question under a key that is unique in this part."""
        return {f"{task.id}/{item.id}": item for task in self.tasks for item in task.questions}


class ExamTest(StrictModel):
    """A mock exam: only the parts that a program can check, in the order of the exam."""

    exam: str
    id: str
    parts: list[ExamTestPart] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def parts_differ(self) -> Self:
        if _has_repeats([part.part for part in self.parts]):
            raise ValueError(f"{self.id}: parts repeat")
        for part in self.parts:
            if _has_repeats([task.id for task in part.tasks]):
                raise ValueError(f"{self.id}: ids of tasks repeat in {part.part}")
        return self


class ExamPage(StrictModel):
    """What is asked and what to know. The parts are described in SPEC, "Exam B1"."""

    exam: str
    about: LocalizedText
    # The day when the rules were last compared with the official ones.
    checked_on: date
    # Only while something about the rules is not certain.
    notice: LocalizedText | None = None
    written_minutes: int
    oral_minutes: int
    pass_percent: int = Field(ge=1, le=100)
    sessions: list[ExamSession]
    parts: list[ExamPart] = Field(min_length=1)
    groups: list[ExamGroup] = Field(min_length=1)
    links: list[ExamLink] = Field(min_length=1)
    # Kept in files of their own, exams/practice.
    practice: list[ExamPractice] = []
    # Mock exams from exams/tests, in the order of their files.
    tests: list[ExamTest] = []

    @property
    def topics(self) -> list[str]:
        return [code for group in self.groups for item in group.items for code in item.all_topics]


class LevelAbility(StrictModel):
    """One thing that the official programme asks for, in plain words."""

    text: LocalizedText
    example: str
    # Topics and stories that teach it. Both empty: the app does not teach it yet.
    topics: list[str] = []
    stories: list[str] = []


class LevelGroup(StrictModel):
    title: LocalizedText
    items: list[LevelAbility] = Field(min_length=1)


class LevelTask(ExamTask):
    """A text with questions, or only questions."""

    lines: list[ExamLine] = []


class LevelArea(StrictModel):
    """A part of the test with its own result, for example grammar."""

    code: str
    title: LocalizedText
    # The text is read aloud and stays hidden until the end.
    is_heard: bool = False
    tasks: list[LevelTask] = Field(min_length=1)

    @property
    def questions(self) -> dict[str, ExamQuestion]:
        """Every question under a key that is unique in this part."""
        return {f"{task.id}/{item.id}": item for task in self.tasks for item in task.questions}


class LevelPractice(StrictModel):
    """Something to write and to say at a level, without an exam."""

    language: str
    level: str
    prompts: list[ExamPrompt] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def prompts_differ(self) -> Self:
        if _has_repeats([item.id for item in self.prompts]):
            raise ValueError(f"{self.level}: ids of prompts repeat")
        return self


class LevelPage(StrictModel):
    """What a level means outside the app, and a test of it. Our own tasks, never copied ones."""

    language: str
    level: str
    about: LocalizedText
    # What no exercise can give.
    beyond: LocalizedText
    pass_percent: int = Field(ge=1, le=100)
    groups: list[LevelGroup] = Field(min_length=1)
    links: list[ExamLink] = Field(min_length=1)
    # Empty if a mock exam checks this level.
    areas: list[LevelArea] = []
    # Kept in files of their own, levels/practice.
    prompts: list[ExamPrompt] = []
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def areas_differ(self) -> Self:
        if _has_repeats([area.code for area in self.areas]):
            raise ValueError(f"{self.level}: parts of the test repeat")
        for area in self.areas:
            if _has_repeats([task.id for task in area.tasks]):
                raise ValueError(f"{self.level}: ids of tasks repeat in {area.code}")
            if area.is_heard and not all(task.lines for task in area.tasks):
                raise ValueError(f"{self.level}: there is nothing to listen to in {area.code}")
        return self

    @property
    def topics(self) -> set[str]:
        """Every topic that this page mentions."""
        asked = {item.topic for area in self.areas for item in area.questions.values()}
        shown = {code for group in self.groups for item in group.items for code in item.topics}
        return shown | {code for code in asked if code}


class StoryLine(StrictModel):
    kind: Literal["line"]
    # None: the story itself is telling.
    speaker: str | None
    text: str
    translation: LocalizedText


class StoryAnswer(StrictModel):
    """What the user says: "Poproszę kaw" and an ending, or a typed word."""

    kind: Literal["answer"]
    prompt: LocalizedText
    before: str
    after: str
    # Empty: the answer is typed. An empty option means "no ending".
    options: list[str]
    # The first one is shown.
    accepted: list[str] = Field(min_length=1)
    translation: LocalizedText
    why: LocalizedText

    @model_validator(mode="after")
    def can_be_answered(self) -> Self:
        if self.options:
            if _has_repeats(self.options) or not set(self.accepted) < set(self.options):
                raise ValueError(f"{self.before}: right and wrong options are needed")
        elif not all(self.accepted):
            raise ValueError(f"{self.before}: a typed answer cannot be empty")
        return self

    @property
    def text(self) -> str:
        return self.before + self.accepted[0] + self.after


class StoryFile(StrictModel):
    story: str
    level: str
    position: int
    title: LocalizedText
    about: LocalizedText
    # Read as fast as people really speak. The other recordings are a little slower.
    is_natural: bool = False
    steps: list[Annotated[StoryLine | StoryAnswer, Field(discriminator="kind")]] = Field(
        min_length=1
    )
    checks: list[Check] = []
    human_reviewed: bool = False


class KeyPair(StrictModel):
    """A word and what it means. The parts that match are marked in both."""

    word: MarkedText
    # In the known language. Nothing is marked if the two words do not look alike.
    meaning: str = Field(min_length=1)


class KeyGuess(StrictModel):
    word: MarkedText
    options: list[str] = Field(min_length=2)
    answer: str

    @model_validator(mode="after")
    def answer_is_an_option(self) -> Self:
        if self.answer not in self.options or _has_repeats(self.options):
            raise ValueError(f"{self.word}: the answer must be one of different options")
        return self


class Key(StrictModel):
    """One pattern: three pairs, a guess, and only then the rule."""

    code: str
    # What stays on the shelf: "rz".
    sign: str = Field(min_length=1, max_length=6)
    title: str
    pairs: list[KeyPair] = Field(min_length=3, max_length=3)
    guess: KeyGuess
    rule: str
    # Where the pattern does not work.
    limit: str
    # The words that do not follow it. The part that misleads is marked.
    exceptions: list[KeyPair] = []
    # Other words that can be understood now.
    opens: list[KeyPair] = Field(min_length=3)


class KeyFile(StrictModel):
    """Written for people who know one particular language, so there is nothing to translate."""

    language: str
    known: BaseLanguage
    sources: list[str] = Field(min_length=1)
    keys: list[Key] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False


class Cue(StrictModel):
    """What stands next to a topic in a comparison: "with whom?"."""

    topic: str
    text: LocalizedText


class ComparedForm(StrictModel):
    # The ending is marked: "Piję wod[ę]." An empty mark means that there is none.
    text: str = Field(pattern=r"^[^\[\]]*\[[^\[\]]*\][^\[\]]*$")
    translation: LocalizedText
    # Only if there is something to notice.
    note: LocalizedText | None = None


class ComparedWord(StrictModel):
    word: str
    translation: LocalizedText
    # In the order of the cues.
    forms: list[ComparedForm]


class SheetRow(StrictModel):
    """One topic of a cheat sheet: a form in every column, and what the table does not show."""

    topic: str
    # Words of the language after which this row is needed.
    signals: str
    singular: list[MarkedText]
    plural: list[MarkedText]
    tip: LocalizedText


class Sheet(StrictModel):
    """All endings of a section on one screen."""

    title: LocalizedText
    about: LocalizedText
    columns: list[LocalizedText] = Field(min_length=1)
    rows: list[SheetRow] = Field(min_length=2)

    @model_validator(mode="after")
    def table_is_full(self) -> Self:
        for row in self.rows:
            if not len(row.singular) == len(row.plural) == len(self.columns):
                raise ValueError(f"{row.topic}: one form for each column")
        return self


class Comparison(StrictModel):
    """One word in every topic of a section, for example in all cases."""

    section: str
    title: LocalizedText
    about: LocalizedText
    cues: list[Cue] = Field(min_length=2)
    words: list[ComparedWord] = Field(min_length=1)
    sheet: Sheet | None = None
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def sheet_has_the_same_topics(self) -> Self:
        topics = [cue.topic for cue in self.cues]
        if self.sheet and [row.topic for row in self.sheet.rows] != topics:
            raise ValueError(f"{self.section}: the sheet needs every topic, in the same order")
        return self

    @model_validator(mode="after")
    def every_word_has_every_form(self) -> Self:
        if _has_repeats([word.word for word in self.words]):
            raise ValueError(f"{self.section}: words repeat")
        for word in self.words:
            if len(word.forms) != len(self.cues):
                raise ValueError(f"{word.word}: one form for each topic")
        return self


class TensePerson(StrictModel):
    word: str
    meaning: LocalizedText


class Tense(StrictModel):
    # Where it is practised. None: the course has no topic for it yet.
    topic: str | None
    # Where it stands on the line. "would" is next to the line: it never happened.
    place: Literal["past", "now", "future", "would"]
    name: str
    title: LocalizedText
    when: LocalizedText
    # Words of the language that often come with it.
    signals: str


class TenseForms(StrictModel):
    # For every person. Polish has two for some: "czyta[łem]" and "czyta[łam]".
    forms: list[Annotated[list[MarkedText], Field(min_length=1, max_length=2)]]
    example: Example


class TenseVerb(StrictModel):
    verb: str
    meaning: LocalizedText
    note: LocalizedText
    # In the order of the tenses.
    tenses: list[TenseForms]


class TensesPage(StrictModel):
    """A few verbs in all tenses, on one line from the past to the future."""

    section: str
    title: LocalizedText
    about: LocalizedText
    persons: list[TensePerson] = Field(min_length=2)
    tenses: list[Tense] = Field(min_length=3)
    verbs: list[TenseVerb] = Field(min_length=1)
    checks: list[Check] = []
    human_reviewed: bool = False

    @model_validator(mode="after")
    def tables_are_full(self) -> Self:
        order = ["past", "now", "future", "would"]
        places = [order.index(tense.place) for tense in self.tenses]
        if places != sorted(places):
            raise ValueError(f"{self.section}: tenses go from the past to the future")
        if _has_repeats([tense.name for tense in self.tenses]):
            raise ValueError(f"{self.section}: tenses repeat")
        if _has_repeats([verb.verb for verb in self.verbs]):
            raise ValueError(f"{self.section}: verbs repeat")
        for verb in self.verbs:
            if len(verb.tenses) != len(self.tenses):
                raise ValueError(f"{verb.verb}: every tense is needed")
            if any(len(item.forms) != len(self.persons) for item in verb.tenses):
                raise ValueError(f"{verb.verb}: a form for each person")
        return self


class CourseSection(StrictModel):
    code: str
    title: LocalizedText
    about: LocalizedText
    topics: list[CourseTopic] = Field(min_length=1)


class FlagBand(StrictModel):
    color: str = Field(pattern="^#[0-9A-F]{6}$")
    # How wide the band is next to the others: the middle of the Spanish flag is 2.
    size: int = Field(ge=1, le=9)


class Flag(StrictModel):
    """Bands are enough for many flags. Another kind of flag needs its own drawing."""

    direction: Literal["rows", "columns"]
    bands: list[FlagBand] = Field(min_length=2, max_length=5)


class LanguageNumber(StrictModel):
    value: LocalizedText
    label: LocalizedText


class LanguagePlace(StrictModel):
    name: LocalizedText
    note: LocalizedText


class FamiliarWord(StrictModel):
    """A word that the reader half knows already."""

    word: str = Field(min_length=1)
    meaning: LocalizedText
    note: LocalizedText


class LanguageMoment(StrictModel):
    when: LocalizedText
    text: LocalizedText


class LanguageStory(StrictModel):
    title: LocalizedText
    text: LocalizedText


class LanguagePage(StrictModel):
    """Why this language is interesting: short facts, each with a source."""

    language: str
    flag: Flag
    # One line for the list of languages.
    fact: LocalizedText
    lead: LocalizedText
    numbers: list[LanguageNumber] = Field(min_length=3, max_length=3)
    places: list[LanguagePlace] = Field(min_length=1)
    words: list[FamiliarWord] = Field(min_length=1)
    history: list[LanguageMoment] = Field(min_length=1)
    famous: list[LanguageStory] = Field(min_length=1)
    links: list[ExamLink] = Field(min_length=1)
    checked_on: date
    human_reviewed: bool = False


class Course(StrictModel):
    """The map of one language: the same parts of topics, by level and by section."""

    language: str
    # The place in the list of languages to learn.
    position: int
    # In the language itself: "polski".
    name: str
    title: LocalizedText
    # The first word of the language that a new user sees.
    hello: str
    # What is ready, honestly.
    about: LocalizedText
    # What a usual keyboard does not have. Shown under a field where an answer is typed.
    letters: str = ""
    levels: list[CourseLevel] = Field(min_length=1)
    exams: list[CourseExam] = []
    sections: list[CourseSection] = Field(min_length=1)

    @property
    def topics(self) -> list[CourseTopic]:
        return [topic for section in self.sections for topic in section.topics]

    @property
    def parts(self) -> list[TopicPart]:
        return [part for topic in self.topics for part in topic.parts]

    @model_validator(mode="after")
    def roadmap_has_every_part_once(self) -> Self:
        in_topics = sorted((part.level, part.code) for part in self.parts)
        in_levels = sorted((level.code, code) for level in self.levels for code in level.parts)
        if in_topics != in_levels:
            different = sorted(set(in_topics) ^ set(in_levels))
            raise ValueError(f"levels and topics must have the same parts: {different}")
        order = [level.code for level in self.levels]
        if unknown := {exam.level for exam in self.exams} - set(order):
            raise ValueError(f"an exam has an unknown level: {sorted(unknown)}")
        for topic in self.topics:
            levels = [order.index(part.level) for part in topic.parts]
            if levels != sorted(levels):
                raise ValueError(f"{topic.code}: parts must go in the order of levels")
        return self


class Content(NamedTuple):
    courses: list[Course]
    skills: list[SkillFile]
    # More phrases for the same topics. They are optional.
    more: list[SkillFile]
    rules: list[RulePage]
    words: list[WordPage]
    letters: list[LetterPage]
    exams: list[ExamPage]
    levels: list[LevelPage]
    comparisons: list[Comparison]
    tenses: list[TensesPage]
    stories: list[StoryFile]
    keys: list[KeyFile]
    languages: list[LanguagePage]

    @property
    def pages(self) -> list[Page]:
        return [*self.rules, *self.words, *self.letters]


def _read[Model: BaseModel](content_dir: Path, pattern: str, model: type[Model]) -> list[Model]:
    paths = sorted(content_dir.glob(pattern))
    return [model.model_validate_json(path.read_text(encoding="utf-8")) for path in paths]


def read_content(content_dir: Path, language: str = "*") -> Content:
    """Every folder is a language. Nothing here depends on which one."""
    courses = _read(content_dir, f"{language}/course.json", Course)
    skills = _read(content_dir, f"{language}/exercises/*.json", SkillFile)
    more = _read(content_dir, f"{language}/more/*.json", SkillFile)
    rules = _read(content_dir, f"{language}/rules/*.json", RulePage)
    words = _read(content_dir, f"{language}/words/*.json", WordPage)
    letters = _read(content_dir, f"{language}/letters/*.json", LetterPage)
    practice = _read(content_dir, f"{language}/exams/practice/*.json", ExamPractice)
    tests = _read(content_dir, f"{language}/exams/tests/*.json", ExamTest)
    exams = [
        page.model_copy(
            update={
                "practice": [item for item in practice if item.exam == page.exam],
                "tests": [item for item in tests if item.exam == page.exam],
            }
        )
        for page in _read(content_dir, f"{language}/exams/*.json", ExamPage)
    ]
    tasks = _read(content_dir, f"{language}/levels/practice/*.json", LevelPractice)
    prompts = {(item.language, item.level): item.prompts for item in tasks}
    levels = [
        page.model_copy(update={"prompts": prompts.pop((page.language, page.level), [])})
        for page in _read(content_dir, f"{language}/levels/*.json", LevelPage)
    ]
    if prompts:
        raise ValueError(f"practice without a level page: {sorted(prompts)}")
    stories = _read(content_dir, f"{language}/stories/*.json", StoryFile)
    comparisons = _read(content_dir, f"{language}/comparisons/*.json", Comparison)
    tenses = _read(content_dir, f"{language}/tenses/*.json", TensesPage)
    keys = _read(content_dir, f"{language}/keys/*.json", KeyFile)
    languages = _read(content_dir, f"{language}/about.json", LanguagePage)
    content = Content(
        courses,
        skills,
        more,
        rules,
        words,
        letters,
        exams,
        levels,
        comparisons,
        tenses,
        stories,
        keys,
        languages,
    )

    if sorted(page.language for page in languages) != sorted(course.language for course in courses):
        raise ValueError("every language needs exactly one page about it")

    parts = [part.code for course in courses for part in course.parts]
    topics = [topic.code for course in courses for topic in course.topics]
    if _has_repeats(topics) or _has_repeats(parts):
        raise ValueError("codes of topics and of their parts must be unique")
    if _has_repeats([exercise.id for file in [*skills, *more] for exercise in file.exercises]):
        raise ValueError("exercise ids must be unique")
    written = sorted(file.skill for file in skills)
    if sorted(page.skill for page in content.pages) != written or _has_repeats(written):
        raise ValueError("every topic with exercises needs exactly one page to read")
    extended = [file.skill for file in more]
    if set(extended) - set(written) or _has_repeats(extended):
        raise ValueError("more practice needs a topic with exercises, and only one file for each")
    if unknown := set(written) - set(parts):
        raise ValueError(f"topics missing from course.json: {sorted(unknown)}")
    if sorted(page.exam for page in exams) != sorted(
        exam.code for course in courses for exam in course.exams
    ):
        raise ValueError("every exam in course.json needs exactly one page")
    topics_of = {
        section.code: [topic.code for topic in section.topics]
        for course in courses
        for section in course.sections
    }
    if _has_repeats([item.section for item in comparisons]):
        raise ValueError("a section has only one comparison")
    for item in comparisons:
        if [cue.topic for cue in item.cues] != topics_of.get(item.section):
            raise ValueError(f"{item.section}: a comparison needs every topic, in the same order")
    if _has_repeats([page.section for page in tenses]):
        raise ValueError("a section has only one page of tenses")
    for page_of_tenses in tenses:
        used = {tense.topic for tense in page_of_tenses.tenses if tense.topic}
        if page_of_tenses.section not in topics_of or used - set(topics):
            raise ValueError(f"{page_of_tenses.section}: tenses need topics from course.json")
    if _has_repeats([story.story for story in stories]):
        raise ValueError("codes of stories must be unique")
    if _has_repeats([key.code for file in keys for key in file.keys]):
        raise ValueError("codes of keys must be unique")
    known_levels = {(course.language, level.code) for course in courses for level in course.levels}
    if {(story.story.split(".")[0], story.level) for story in stories} - known_levels:
        raise ValueError("a story needs a level of its language")
    described = [(page.language, page.level) for page in levels]
    if set(described) - known_levels or _has_repeats([f"{a}.{b}" for a, b in described]):
        raise ValueError("a level page needs a level of its language, and only one for each")
    if unknown := {code for page in levels for code in page.topics} - set(topics):
        raise ValueError(f"a level asks for topics missing from course.json: {sorted(unknown)}")
    shown = {code for page in levels for g in page.groups for x in g.items for code in x.stories}
    if unknown := shown - {story.story for story in stories}:
        raise ValueError(f"a level page shows unknown stories: {sorted(unknown)}")
    exam_parts = [(page.exam, part.code) for page in exams for part in page.parts]
    practised = [(item.exam, item.part) for item in practice]
    if set(practised) - set(exam_parts) or len(set(practised)) != len(practised):
        raise ValueError("practice needs a part of an exam, and only one file for each")
    if _has_repeats([f"{test.exam}/{test.id}" for test in tests]):
        raise ValueError("ids of the mock tests of an exam must be unique")
    tested = {(test.exam, part.part) for test in tests for part in test.parts}
    if tested - set(exam_parts):
        raise ValueError("a mock test needs an exam with the same parts")
    if unknown := {code for page in exams for code in page.topics} - set(topics):
        raise ValueError(f"an exam asks for topics missing from course.json: {sorted(unknown)}")
    return content


def load_content(session: Session, content: Content) -> None:
    """Safe to run again: changed items are updated, removed ones are hidden."""
    # Drills are made of this module's models, so it cannot import them at the top.
    from app.drills import word_drill

    session.execute(update(Exercise).values(is_active=False))
    session.execute(update(Skill).values(topic_code=None))
    session.execute(delete(Rule))
    session.execute(delete(Topic))
    session.execute(delete(Section))
    session.execute(delete(Level))
    session.execute(delete(Exam))
    session.execute(delete(LearnedLanguage))
    session.execute(delete(Story))
    session.execute(delete(LanguageKey))
    exam_pages = {page.exam: page for page in content.exams}
    comparisons = {item.section: item for item in content.comparisons}
    tenses = {item.section: item for item in content.tenses}
    for course in content.courses:
        level_pages = {
            page.level: page for page in content.levels if page.language == course.language
        }
        page = next(item for item in content.languages if item.language == course.language)
        _load_course(session, course, page, exam_pages, level_pages, comparisons, tenses)
    for file in content.skills:
        _load_exercises(session, file.skill, file.exercises, is_extra=False)
    for file in content.more:
        _load_exercises(session, file.skill, file.exercises, is_extra=True)
    for words in content.words:
        _load_exercises(session, words.skill, word_drill(words), is_extra=True)
    session.add_all(
        Story(
            code=story.story,
            language=story.story.split(".")[0],
            position=story.position,
            payload=story.model_dump(),
        )
        for story in content.stories
    )
    session.add_all(
        LanguageKey(
            code=key.code,
            language=file.language,
            known=file.known,
            position=position,
            payload=key.model_dump(),
        )
        for file in content.keys
        for position, key in enumerate(file.keys)
    )
    session.add_all(
        Rule(skill_code=page.skill, payload=page.model_dump()) for page in content.pages
    )


def _load_exercises(
    session: Session,
    skill: str,
    exercises: Sequence[ChoiceExercise | SentenceExercise],
    *,
    is_extra: bool,
) -> None:
    rows = [
        {
            "id": exercise.id,
            "skill_code": skill,
            "position": position,
            "kind": exercise.kind,
            "payload": exercise.model_dump(),
            "is_active": True,
            "is_extra": is_extra,
        }
        for position, exercise in enumerate(exercises)
    ]
    if not rows:
        return
    new = insert(Exercise).values(rows)
    session.execute(
        new.on_conflict_do_update(
            index_elements=["id"], set_={name: new.excluded[name] for name in rows[0]}
        )
    )


def _load_course(
    session: Session,
    course: Course,
    page: LanguagePage,
    exam_pages: dict[str, ExamPage],
    level_pages: dict[str, LevelPage],
    comparisons: dict[str, Comparison],
    tenses: dict[str, TensesPage],
) -> None:
    session.add(
        LearnedLanguage(
            code=course.language,
            position=course.position,
            name=course.name,
            title=course.title.model_dump(),
            hello=course.hello,
            about=course.about.model_dump(),
            page=page.model_dump(mode="json"),
        )
    )
    session.add_all(
        Level(
            language=course.language,
            code=level.code,
            position=position,
            title=level.title.model_dump(),
            about=level.about.model_dump(),
            start=level.start.model_dump(),
            stages=[stage.model_dump() for stage in level.stages],
            page=level_pages[level.code].model_dump() if level.code in level_pages else None,
        )
        for position, level in enumerate(course.levels)
    )
    session.add_all(
        Exam(
            code=exam.code,
            language=course.language,
            position=position,
            level=exam.level,
            title=exam.title.model_dump(),
            start=exam.start.model_dump(),
            page=exam_pages[exam.code].model_dump(mode="json"),
        )
        for position, exam in enumerate(course.exams)
    )
    session.add_all(
        Section(
            code=section.code,
            language=course.language,
            position=position,
            title=section.title.model_dump(),
            about=section.about.model_dump(),
            comparison=comparisons[section.code].model_dump()
            if section.code in comparisons
            else None,
            tenses=tenses[section.code].model_dump() if section.code in tenses else None,
        )
        for position, section in enumerate(course.sections)
    )
    session.add_all(
        Topic(
            code=topic.code,
            section_code=section.code,
            position=position,
            name=topic.name,
            title=topic.title.model_dump(),
            example=topic.example.model_dump(),
        )
        for section in course.sections
        for position, topic in enumerate(section.topics)
    )
    # The skills below point at these rows.
    session.flush()
    in_roadmap = {code: place for level in course.levels for place, code in enumerate(level.parts)}
    for topic in course.topics:
        for part in topic.parts:
            row = {
                "code": part.code,
                "topic_code": topic.code,
                "language": course.language,
                "level": part.level,
                "position": in_roadmap[part.code],
                "title": part.title.model_dump() if part.title else None,
            }
            session.execute(
                insert(Skill).values(row).on_conflict_do_update(index_elements=["code"], set_=row)
            )


@lru_cache
def letters_of(language: str) -> str:
    """Read from the file: one line of text does not need a table."""
    path = get_settings().content_dir / language / "course.json"
    if not path.is_file():
        return ""
    return Course.model_validate_json(path.read_text(encoding="utf-8")).letters


class GlossaryWord(LocalizedText):
    """What one form means. The meaning fits every phrase of the course where the form stands."""

    # What stands in a dictionary: "gehen" for "ging", "der Abend" for "Abend".
    base: str | None = Field(default=None, min_length=1)


class Glossary(StrictModel):
    language: str
    # They mean nothing: "Berlin", "Anna".
    names: list[str]
    # In small letters, as they stand in phrases: "ging" and not "gehen".
    words: dict[str, GlossaryWord]


@lru_cache
def glossary_of(language: str) -> Glossary | None:
    """Read from the file, as the letters are: it is the same for everybody and never searched."""
    path = get_settings().content_dir / language / "glossary.json"
    if not path.is_file():
        return None
    return Glossary.model_validate_json(path.read_text(encoding="utf-8"))


def main() -> None:
    with Session(get_engine()) as session, session.begin():
        load_content(session, read_content(get_settings().content_dir))


if __name__ == "__main__":
    # Started as a script, this file is "__main__", and the drills import "app.content": two copies
    # of every class. The work is done by the copy that the drills know.
    from app.content import main as load

    load()
