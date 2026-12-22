import json
import shutil
from pathlib import Path

import pytest

from app.config import REPO_ROOT
from app.content import marked_words, read_content

CONTENT = REPO_ROOT / "content"
RULE = Path("pl/rules/accusative.json")


def test_every_topic_has_ten_exercises_and_a_rule() -> None:
    content = read_content(CONTENT)
    assert content.rules
    for file in content.skills:
        assert len(file.exercises) == 10, file.skill


def test_marked_words() -> None:
    assert marked_words("Piję dobr[ą] kaw[ę].") == ["dobrą", "kawę"]
    assert marked_words("dom[]") == ["dom"]


def test_a_topic_without_a_rule_is_rejected(tmp_path: Path) -> None:
    content = shutil.copytree(CONTENT, tmp_path / "content")
    (content / RULE).unlink()
    with pytest.raises(ValueError, match="rule page"):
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
    course["levels"][1]["parts"].remove("pl.case.genitive")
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
