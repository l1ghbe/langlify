"""Looks up every ending in the Morfeusz dictionary. Not part of the running app.

Run from backend/: uv run --group content python -m scripts.check_forms
"""

import sys

import morfeusz2

from app.config import get_settings
from app.content import Content, Course, RulePage, SkillFile, WordPage, marked_words, read_content

CASE_TAGS = {
    "pl.case.nominative": "nom",
    "pl.case.genitive": "gen",
    "pl.case.dative": "dat",
    "pl.case.accusative": "acc",
    "pl.case.instrumental": "inst",
    "pl.case.locative": "loc",
    "pl.case.vocative": "voc",
}

NUMBERS = ("sg", "pl")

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
            word = stem + ending
            forms = {number: set().union(*cases_of(word, number).values()) for number in NUMBERS}
            is_right = case in forms[exercise.number]
            ok = is_right == (ending in exercise.accepted) and any(forms.values())
            report(ok, exercise.id, word, *(f"{n}:{sorted(cases)}" for n, cases in forms.items()))


def check_rule(rule: RulePage, case: str) -> None:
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


def check_words(page: WordPage) -> None:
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
        common = set.intersection(*(readings(word) for word in exercise.options))
        report(bool(common), exercise.id, *exercise.options, sorted(common)[:4])


def check_exam_texts(content: Content) -> None:
    """Texts are not taught word by word, but every word has to exist."""
    for page in content.exams:
        for practice in page.practice:
            groups = {
                task.id: [line.text for line in task.lines]
                + [
                    text
                    for question in task.questions
                    for text in (question.text, *question.options)
                ]
                for task in practice.tasks
            } | {
                prompt.id: [prompt.task, *prompt.points, *prompt.sample]
                + [phrase.text for phrase in prompt.phrases]
                for prompt in practice.prompts
            }
            for name, texts in groups.items():
                unknown = {
                    word
                    for text in texts
                    for _, _, (word, _, tag, _, _) in dictionary.analyse(text)
                    if tag == "ign"
                }
                report(not unknown, practice.part, name, *sorted(unknown))


def main() -> int:
    content = read_content(get_settings().content_dir)
    for course in content.courses:
        check_course(course)
    for file in content.skills:
        if file.skill in CASE_TAGS:
            check_exercises(file, CASE_TAGS[file.skill])
        else:
            check_word_exercises(file)
    for rule in content.rules:
        check_rule(rule, CASE_TAGS[rule.skill])
    for page in content.words:
        check_words(page)
    check_exam_texts(content)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
