"""Looks up every ending in the Morfeusz dictionary. Not part of the running app.

Run from backend/: uv run --group content python -m scripts.check_forms
"""

import sys

import morfeusz2

from app.config import get_settings
from app.content import Course, RulePage, SkillFile, marked_words, read_content

CASE_TAGS = {
    "pl.case.nominative": "nom",
    "pl.case.genitive": "gen",
    "pl.case.dative": "dat",
    "pl.case.accusative": "acc",
    "pl.case.instrumental": "inst",
    "pl.case.locative": "loc",
    "pl.case.vocative": "voc",
}

dictionary = morfeusz2.Morfeusz(expand_tags=True)
problems = 0


def report(ok: bool, *details: object) -> None:
    global problems
    problems += not ok
    print("ok " if ok else "BAD", *details)


def cases_of(word: str, number: str, kinds: tuple[str, ...] = ("subst",)) -> dict[str, set[str]]:
    """For every dictionary entry of the word: the cases that this form can be."""
    found: dict[str, set[str]] = {}
    for _, _, (_, lemma, tag, _, _) in dictionary.analyse(word):
        kind, *parts = tag.split(":")
        if kind in kinds and number in parts[0].split("."):
            found.setdefault(lemma, set()).update(parts[1].split("."))
    return found


def check_exercises(file: SkillFile, case: str) -> None:
    for exercise in file.exercises:
        stem = exercise.before.split()[-1]
        for ending in exercise.options:
            cases = set().union(*cases_of(stem + ending, "sg").values())
            ok = (case in cases) == (ending in exercise.accepted) and bool(cases)
            report(ok, exercise.id, stem + ending, sorted(cases))


def check_rule(rule: RulePage, case: str) -> None:
    for number, rows in (("sg", rule.endings.singular), ("pl", rule.endings.plural)):
        for row in rows:
            [form] = marked_words(row.form)
            base_entries, form_entries = cases_of(row.base, number), cases_of(form, number)
            # Both forms must belong to the same word.
            ok = any(
                "nom" in cases and case in form_entries.get(lemma, set())
                for lemma, cases in base_entries.items()
            )
            report(ok, rule.name, number, row.base, "->", form)
    for example in rule.examples:
        check_example(rule.name, example.text, example.case or case)


def check_example(name: str, text: str, case: str) -> None:
    for word in marked_words(text):
        kinds = ("subst", "adj")
        # Singular first: "kawy" is one coffee here, not the plural.
        entries = cases_of(word, "sg", kinds) or cases_of(word, "pl", kinds)
        cases = set().union(*entries.values())
        report(case in cases, name, word, case, sorted(cases))


def check_course(course: Course) -> None:
    for topic in course.topics:
        if case := CASE_TAGS.get(topic.code):
            check_example(topic.name, topic.example.text, case)


def main() -> int:
    content = read_content(get_settings().content_dir)
    for course in content.courses:
        check_course(course)
    for file in content.skills:
        check_exercises(file, CASE_TAGS[file.skill])
    for rule in content.rules:
        check_rule(rule, CASE_TAGS[rule.skill])
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
