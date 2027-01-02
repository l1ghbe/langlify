import json
import shutil
from pathlib import Path

import pytest

from app.config import REPO_ROOT
from app.content import ChoiceExercise, SentenceExercise, marked_words, read_content
from app.domain.answers import Verdict, normalize, words_of

CONTENT = REPO_ROOT / "content"
RULE = Path("pl/rules/accusative.json")


def test_every_topic_goes_from_easy_to_hard() -> None:
    content = read_content(CONTENT)
    assert content.rules
    for file in content.skills:
        replies = [item for item in file.choices if item.kind == "reply"]
        assert len(file.choices) - len(replies) == 10, file.skill
        # From easy to hard: the whole sentences come after the choices.
        assert file.exercises == [*file.choices, *file.sentences], file.skill
        section = file.skill.split(".")[1]
        kinds = [item.kind for item in file.sentences]
        assert len(replies) == (2 if section == "words" else 0), file.skill
        if section == "words":
            assert kinds == ["listen", "listen"], file.skill
        elif section != "sounds":
            assert kinds == ["order", "order", "correct", "translate"], file.skill


def test_tiles_tell_nothing() -> None:
    for file in read_content(CONTENT).skills:
        for item in file.sentences:
            if item.kind == "order":
                right = [word.lower() for word in words_of(item.solution)]
                assert [word.lower() for word in item.tiles[: len(right)]] != right, item.id


def test_a_wrong_tile_is_not_a_forgotten_mark() -> None:
    [file] = [x for x in read_content(CONTENT).skills if x.skill == "pl.case.instrumental"]
    order = file.sentences[0]
    assert order.check("Moja siostra jest nauczycielką") is Verdict.CORRECT
    assert order.check("Moja siostra jest nauczycielka") is Verdict.WRONG


def test_the_right_word_counts_in_a_wrong_place() -> None:
    [file] = [x for x in read_content(CONTENT).skills if x.skill == "pl.case.nominative"]
    [correct] = [x for x in file.sentences if x.kind == "correct"]
    assert correct.wrong == "Gdzie jest moja torbę?"
    assert correct.check("Gdzie jest moja torba?") is Verdict.CORRECT
    # The first word was pressed, but the form is the right one.
    assert correct.check("torba jest moja torbę?") is Verdict.CORRECT
    assert correct.check("torbą jest moja torbę?") is Verdict.WRONG
    assert correct.check("Gdzie jest moja torbę?") is Verdict.WRONG
    assert correct.check("torba torba moja torbę?") is Verdict.WRONG


@pytest.mark.parametrize(
    ("change", "problem"),
    [
        ({"wrong": "Czekam na mamę."}, "is right"),
        ({"wrong": "Czeka na mama."}, "exactly one word"),
        ({"wrong": None}, "only a sentence to correct"),
        ({"kind": "order", "wrong": None, "accepted": ["Czekam na mamę.", "Idę."]}, "no words"),
        ({"kind": "order", "wrong": None, "accepted": ["Czekam."]}, "cannot be mixed"),
        ({"extra": ["tata"]}, "extra"),
    ],
)
def test_a_sentence_that_makes_no_sense_is_rejected(
    change: dict[str, object], problem: str
) -> None:
    text = {"ru": "Жду маму.", "en": "I am waiting for mum."}
    exercise = {
        "id": "x",
        "kind": "correct",
        "accepted": ["Czekam na mamę."],
        "wrong": "Czekam na mama.",
        "translation": text,
        "reason": text,
    }
    assert SentenceExercise.model_validate(exercise)
    with pytest.raises(ValueError, match=problem):
        SentenceExercise.model_validate(exercise | change)


def test_only_a_sound_is_read_aloud_before_the_answer() -> None:
    """Otherwise the browser would know the solution."""
    sounds = [x for x in read_content(CONTENT).skills if x.skill.startswith("pl.sounds.")]
    exercise = sounds[0].choices[0]
    assert exercise.kind == "sound"
    assert exercise.say
    with pytest.raises(ValueError, match="something to hear"):
        ChoiceExercise.model_validate(exercise.model_dump() | {"kind": "ending"})


def test_marked_words() -> None:
    assert marked_words("Piję dobr[ą] kaw[ę].") == ["dobrą", "kawę"]
    assert marked_words("dom[]") == ["dom"]


def test_a_topic_without_a_rule_is_rejected(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    (content / RULE).unlink()
    with pytest.raises(ValueError, match="one page to read"):
        read_content(content)


def test_a_rule_missing_a_language_is_rejected(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    rule = json.loads((content / RULE).read_text(encoding="utf-8"))
    del rule["when"][0]["text"]["en"]
    (content / RULE).write_text(json.dumps(rule), encoding="utf-8")
    with pytest.raises(ValueError, match=r"when\.0\.text\.en"):
        read_content(content)


def test_a_topic_missing_from_the_course_is_rejected(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    course = (content / "pl/course.json").read_text(encoding="utf-8")
    (content / "pl/course.json").write_text(course.replace('"pl.case.genitive"', '"pl.case.other"'))
    with pytest.raises(ValueError, match=r"pl\.case\.genitive"):
        read_content(content)


def test_a_part_missing_from_the_roadmap_is_rejected(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    course = json.loads((content / "pl/course.json").read_text(encoding="utf-8"))
    course["levels"][1]["stages"][1]["parts"].remove("pl.case.genitive")
    (content / "pl/course.json").write_text(json.dumps(course), encoding="utf-8")
    with pytest.raises(ValueError, match=r"same parts.*pl\.case\.genitive"):
        read_content(content)


def test_a_verb_without_a_form_for_every_person_is_rejected(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    path = content / "pl/rules/present.json"
    rule = json.loads(path.read_text(encoding="utf-8"))
    rule["conjugations"][0]["verbs"][0]["forms"].pop()
    path.write_text(json.dumps(rule), encoding="utf-8")
    with pytest.raises(ValueError, match="czytać: every person needs one form"):
        read_content(content)


def test_a_rule_has_a_table(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    path = content / "pl/rules/time.json"
    rule = json.loads(path.read_text(encoding="utf-8"))
    path.write_text(json.dumps(rule | {"tables": []}), encoding="utf-8")
    with pytest.raises(ValueError, match="endings, conjugations or tables"):
        read_content(content)


def test_options_differ_for_the_program_too() -> None:
    """ "China" and "china" are one answer, because the case of letters is not checked."""
    content = read_content(CONTENT)
    same = [
        item.id
        for file in [*content.skills, *content.more]
        for item in file.exercises
        if isinstance(item, ChoiceExercise)
        and len({normalize(option) for option in item.options}) < len(item.options)
    ]
    assert same == []


def test_a_mistake_in_a_mark_is_still_a_mistake() -> None:
    [item] = [
        exercise
        for file in read_content(CONTENT, "pl").skills
        for exercise in file.exercises
        if exercise.id == "pl-pas-013"
    ]
    assert isinstance(item, SentenceExercise)
    assert item.check("Zamknięto główna drogę.") is Verdict.WRONG
    assert item.check("Zamknięto główną droge.") is Verdict.MISSING_MARKS
    assert item.check("Zamknięto główną drogę.") is Verdict.CORRECT
