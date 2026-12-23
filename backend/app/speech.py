"""Recorded speech: which texts are read aloud, and where the file of each one is."""

from collections.abc import Iterator
from hashlib import sha256
from pathlib import Path
from typing import NamedTuple

from app.content import ChoiceExercise, Content, StoryAnswer


class Line(NamedTuple):
    language: str
    text: str
    # Who says it. The recorder chooses a voice that fits the name.
    speaker: str | None = None


def file_name(text: str) -> str:
    """The name changes with the text, so a phrase that was edited never keeps its old recording."""
    return f"{sha256(text.encode()).hexdigest()[:20]}.m4a"


def recording(content_dir: Path, language: str, text: str) -> Path:
    return content_dir / language / "audio" / file_name(text)


def without_marks(text: str) -> str:
    """ "Piję kaw[ę]." is read as "Piję kawę." """
    return text.replace("[", "").replace("]", "")


def spoken_lines(content: Content) -> Iterator[Line]:
    """Everything that has a button to listen to."""
    for file in content.skills:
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
    for story in content.stories:
        for step in story.steps:
            speaker = None if isinstance(step, StoryAnswer) else step.speaker
            yield Line(story.story.split(".")[0], step.text, speaker)
    for exam in content.exams:
        language = exam.exam.split(".")[0]
        heard = [task for item in exam.practice if item.part == "listening" for task in item.tasks]
        if exam.test:
            heard += [
                task for part in exam.test.parts if part.part == "listening" for task in part.tasks
            ]
        for task in heard:
            for line in task.lines:
                yield Line(language, line.text, line.speaker)
    for level in content.levels:
        for area in level.areas:
            if area.is_heard:
                for heard_task in area.tasks:
                    for line in heard_task.lines:
                        yield Line(level.language, line.text, line.speaker)
