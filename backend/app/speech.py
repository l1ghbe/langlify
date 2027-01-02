"""Recorded speech: which texts are read aloud, and where the file of each one is."""

import json
from collections.abc import Iterator
from functools import cache
from hashlib import sha256
from pathlib import Path
from typing import NamedTuple

from app.content import ChoiceExercise, Content, ExamPrompt, StoryAnswer


class Line(NamedTuple):
    language: str
    text: str
    # Who says it. The recorder chooses a voice that fits the name.
    speaker: str | None = None
    # At the speed of life, for people who are ready for it.
    is_natural: bool = False


def file_name(text: str) -> str:
    """The name changes with the text, so a phrase that was edited never keeps its old recording."""
    return f"{sha256(text.encode()).hexdigest()[:20]}.m4a"


def recording(content_dir: Path, language: str, text: str) -> Path:
    return content_dir / language / "audio" / file_name(text)


@cache
def has_recordings(content_dir: Path, language: str) -> bool:
    """content/audio.json names an archive for every language that has been read aloud."""
    return language in json.loads((content_dir / "audio.json").read_text())


def without_marks(text: str) -> str:
    """ "Piję kaw[ę]." is read as "Piję kawę." """
    return text.replace("[", "").replace("]", "")


def _samples(language: str, prompts: list[ExamPrompt]) -> Iterator[Line]:
    """A sample of speaking has to be heard, and one of writing does not."""
    for prompt in prompts:
        if prompt.words is None:
            for paragraph in prompt.sample:
                yield Line(language, paragraph)


def spoken_lines(content: Content) -> Iterator[Line]:
    """Everything that has a button to listen to."""
    for file in [*content.skills, *content.more]:
        language = file.skill.split(".")[0]
        for exercise in file.exercises:
            yield Line(language, exercise.solution)
            if isinstance(exercise, ChoiceExercise) and exercise.say:
                yield Line(language, exercise.say)
    for words in content.words:
        language = words.skill.split(".")[0]
        for word in words.words:
            yield Line(language, word.word)
            yield Line(language, without_marks(word.example.text))
    for page in content.letters:
        for group in page.groups:
            for letter in group.letters:
                yield Line(page.skill.split(".")[0], without_marks(letter.example.text))
    for topic_page in content.pages:
        for phrase in topic_page.phrases:
            yield Line(topic_page.skill.split(".")[0], phrase.text)
    for tenses in content.tenses:
        for verb in tenses.verbs:
            for tense in verb.tenses:
                yield Line(tenses.section.split(".")[0], without_marks(tense.example.text))
    for story in content.stories:
        for step in story.steps:
            speaker = None if isinstance(step, StoryAnswer) else step.speaker
            yield Line(story.story.split(".")[0], step.text, speaker, story.is_natural)
    for exam in content.exams:
        language = exam.exam.split(".")[0]
        heard = [task for item in exam.practice if item.part == "listening" for task in item.tasks]
        heard += [
            task
            for test in exam.tests
            for part in test.parts
            if part.part == "listening"
            for task in part.tasks
        ]
        for item in exam.practice:
            yield from _samples(language, item.prompts)
        for task in heard:
            for line in task.lines:
                yield Line(language, line.text, line.speaker)
    for level in content.levels:
        yield from _samples(level.language, level.prompts)
        for area in level.areas:
            if area.is_heard:
                for heard_task in area.tasks:
                    for line in heard_task.lines:
                        yield Line(level.language, line.text, line.speaker)
