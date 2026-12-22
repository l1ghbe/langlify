"""Looks up every ending in the Morfeusz dictionary. Not part of the running app.

Run from backend/: uv run --group content python -m scripts.check_forms
"""

import re
import sys

import morfeusz2

from app.config import get_settings
from app.content import Course, RulePage, SkillFile, WordPage, marked_words, read_content

CASE_TAGS = {
    "pl.case.nominative": "nom",
    "pl.case.genitive": "gen",
    "pl.case.genitive.a2": "gen",
    "pl.case.genitive.b1": "gen",
    "pl.case.dative": "dat",
    "pl.case.accusative": "acc",
    "pl.case.instrumental": "inst",
    "pl.case.locative": "loc",
    "pl.case.vocative": "voc",
}

# How the dictionary marks the forms of a verb topic. A perfective verb in "fin" is the future.
VERB_TAGS = {
    "pl.verb.present": ("fin", "imperf"),
}

NUMBERS = ("sg", "pl")
PERSONS = ("sg:pri", "sg:sec", "sg:ter", "pl:pri", "pl:sec", "pl:ter")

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
        stem = exercise.before.split()[-1] if exercise.kind == "ending" else ""
        for ending in exercise.options:
            word = stem + ending
            forms = {number: set().union(*cases_of(word, number).values()) for number in NUMBERS}
            is_right = case in forms[exercise.number]
            ok = is_right == (ending in exercise.accepted) and any(forms.values())
            report(ok, exercise.id, word, *(f"{n}:{sorted(cases)}" for n, cases in forms.items()))


def check_rule(rule: RulePage, case: str) -> None:
    if rule.endings is None:
        report(False, rule.name, "no endings")
        return
    for number, rows in (("sg", rule.endings.singular), ("pl", rule.endings.plural)):
        for row in rows:
            [form] = marked_words(row.form)
            form_entries = cases_of(form, number)
            if row.base is None:
                ok = any(case in cases for cases in form_entries.values())
                report(ok, rule.name, number, form)
                continue
            # The plural of the nominative is compared with the singular.
            base_entries = cases_of(row.base, number) or cases_of(row.base, "sg")
            # Both forms must belong to the same word.
            ok = any(
                "nom" in cases and case in form_entries.get(lemma, set())
                for lemma, cases in base_entries.items()
            )
            report(ok, rule.name, number, row.base, "->", form)
    for example in rule.examples:
        check_example(rule.name, example.text, example.case or case)


def persons_of(word: str, tags: tuple[str, str]) -> dict[str, set[str]]:
    """For every verb that has this form: who does it, for example "sg:pri" for "I"."""
    kind, aspect = tags
    found: dict[str, set[str]] = {}
    for _, _, (_, entry, tag, _, _) in dictionary.analyse(word):
        parts = tag.split(":")
        if parts[0] == kind and aspect in parts[3].split("."):
            lemma = entry.split(":")[0]
            persons = {f"{n}:{p}" for n in parts[1].split(".") for p in parts[2].split(".")}
            found.setdefault(lemma, set()).update(persons)
    return found


def check_verb_exercises(file: SkillFile, tags: tuple[str, str]) -> None:
    """All options are forms of one verb, and only the accepted one is for the right person."""
    for exercise in file.exercises:
        stem = exercise.before.split()[-1]
        forms = {ending: persons_of(stem + ending, tags) for ending in exercise.options}
        common = set.intersection(*(set(entries) for entries in forms.values()))
        if exercise.person is None:
            report(False, exercise.id, "no person")
            continue
        who = PERSONS[exercise.person - 1 + 3 * NUMBERS.index(exercise.number)]
        for ending, entries in forms.items():
            persons = set().union(*(entries[lemma] for lemma in common))
            ok = bool(persons) and (who in persons) == (ending in exercise.accepted)
            report(ok, exercise.id, stem + ending, who, sorted(persons), *sorted(common))


def check_verb_rule(rule: RulePage, tags: tuple[str, str]) -> None:
    if rule.conjugation is None:
        report(False, rule.name, "no conjugation")
        return
    for table in rule.conjugation.verbs:
        for who, text in zip(PERSONS, table.forms, strict=True):
            [form] = marked_words(text)
            persons = persons_of(form, tags).get(table.verb, set())
            report(who in persons, rule.name, table.verb, form, who, sorted(persons))
    for example in rule.examples:
        check_verb_example(rule.name, example.text, tags)


def check_verb_example(name: str, text: str, tags: tuple[str, str]) -> None:
    for word in marked_words(text):
        report(bool(persons_of(word, tags)), name, word, persons_of(word, tags))


def check_example(name: str, text: str, case: str) -> None:
    for word in marked_words(text):
        kinds = ("subst", "adj")
        # Singular first: "kawy" is one coffee here, not the plural.
        entries = cases_of(word, "sg", kinds) or cases_of(word, "pl", kinds)
        if case == "nom" and not any("nom" in cases for cases in entries.values()):
            # "To są książki": the same form is also the genitive of one book.
            entries = cases_of(word, "pl", kinds)
        cases = set().union(*entries.values())
        report(case in cases, name, word, case, sorted(cases))


def check_course(course: Course) -> None:
    for topic in course.topics:
        if case := CASE_TAGS.get(topic.code):
            check_example(topic.name, topic.example.text, case)
        elif tags := VERB_TAGS.get(topic.code):
            check_verb_example(topic.name, topic.example.text, tags)


def readings(word: str) -> set[str]:
    """Everything a noun or an adjective can be here, for example "sg:acc" or "sg:nom:f"."""
    found = set()
    for _, _, (_, _, tag, _, _) in dictionary.analyse(word):
        kind, *parts = tag.split(":")
        if kind not in ("subst", "adj") or len(parts) < 3:
            continue
        for number in parts[0].split("."):
            for case in parts[1].split("."):
                if kind == "subst":
                    found.add(f"{number}:{case}")
                else:
                    found.update(f"{number}:{case}:{gender}" for gender in parts[2].split("."))
    return found


# Greetings and spelling: the dictionary only has to know the words.
PHRASES = "pl.words.start"


def check_known(name: str, text: str) -> None:
    text = re.sub(r"[\[\]]", "", text)
    ok = all(tag != "ign" for _, _, (_, _, tag, _, _) in dictionary.analyse(text))
    report(ok, name, text)


def check_words(page: WordPage) -> None:
    if page.skill == PHRASES:
        for item in page.words:
            check_known(page.name, item.word)
            check_known(page.name, item.example.text)
        return
    for item in page.words:
        if item.forms:
            for form, gender in zip(item.forms, ("m1", "f", "n"), strict=True):
                report(f"sg:nom:{gender}" in readings(form), page.name, form, gender)
        elif item.gender:
            genders = {
                tag.split(":")[3][0]
                for _, _, (_, _, tag, _, _) in dictionary.analyse(item.word)
                if tag.startswith("subst:sg") and "nom" in tag.split(":")[2].split(".")
            }
            report(item.gender in genders, page.name, item.word, item.gender, sorted(genders))
        else:
            report("pl:nom" in readings(item.word), page.name, item.word, "plural")
        for word in marked_words(item.example.text):
            report(bool(readings(word)), page.name, word)


def check_word_exercises(file: SkillFile) -> None:
    """All options must fit the phrase, so that only the meaning decides."""
    for exercise in file.exercises:
        if file.skill == PHRASES:
            # A wrong ending is a wrong spelling here, so only the right one is a word.
            check_known(exercise.id, exercise.solution)
            if exercise.kind == "word":
                for option in exercise.options:
                    check_known(exercise.id, option)
            continue
        common = set.intersection(*(readings(word) for word in exercise.options))
        report(bool(common), exercise.id, *exercise.options, sorted(common)[:4])


def main() -> int:
    content = read_content(get_settings().content_dir)
    for course in content.courses:
        check_course(course)
    for file in content.skills:
        if file.skill in CASE_TAGS:
            check_exercises(file, CASE_TAGS[file.skill])
        elif file.skill in VERB_TAGS:
            check_verb_exercises(file, VERB_TAGS[file.skill])
        else:
            check_word_exercises(file)
    for rule in content.rules:
        if rule.skill in VERB_TAGS:
            check_verb_rule(rule, VERB_TAGS[rule.skill])
        else:
            check_rule(rule, CASE_TAGS[rule.skill])
    for page in content.words:
        check_words(page)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
