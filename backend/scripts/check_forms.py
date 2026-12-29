"""Looks up every Polish ending in the Morfeusz dictionary. Not part of the running app.

Run from backend/: uv run --group content python -m scripts.check_forms
"""

import re
import sys

import morfeusz2

from app.config import get_settings
from app.content import (
    Content,
    Course,
    LetterPage,
    RulePage,
    SkillFile,
    StoryAnswer,
    WordPage,
    marked_words,
    read_content,
)
from app.domain.answers import words_of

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

VERBS = "pl.verb."
NUMBERS_AND_TIME = "pl.number."
# Here the start of the word is the question, not the form: "wychodzę" and "wchodzę".
WITHOUT_FORM = ("pl.verb.motion", "pl.verb.going")
# Here a verb decides about the words around it, so the options are words of any kind.
AROUND_VERBS = (
    "pl.verb.modals",
    "pl.verb.government",
    "pl.verb.passive",
    "pl.verb.participles",
)
# Their rule pages have tables of any kind, like the ones about numbers.
WITH_TABLES = (NUMBERS_AND_TIME, "pl.sentence.", *AROUND_VERBS)
# The dictionary also has a rare "kupić", "to pile up". Everybody understands "to buy".
RARE_VERBS = {("kupić", "imperf")}

NUMBERS = ("sg", "pl")
PERSONS = {"pri": "1", "sec": "2", "ter": "3"}
GENDERS = {"sg:m1": "m", "sg:m2": "m", "sg:m3": "m", "sg:f": "f", "sg:n": "n", "pl:m1": "men"}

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
    for exercise in file.choices:
        stem = exercise.before.split()[-1] if exercise.kind == "ending" else ""
        # "Pies" is also an insult, and then its plural has other endings.
        accepted = [cases_of(stem + x, exercise.number) for x in exercise.accepted]
        lemmas = {lemma for found in accepted for lemma, cases in found.items() if case in cases}
        for ending in exercise.options:
            word = stem + ending
            forms = {
                number: set().union(*(x for k, x in cases_of(word, number).items() if k in lemmas))
                for number in NUMBERS
            }
            is_right = case in forms[exercise.number]
            # A form that does not exist, like "chlebu", is a mistake that people make.
            ok = is_right == (ending in exercise.accepted)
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


def verb_forms(word: str) -> dict[str, set[str]]:
    """For every verb that has this form: what it is, with the aspect and without it.

    "present:sg:1", "future:sg:1", "past:sg:f:1", "would:sg:f:1", "ask:sg:2", "inf". In the plural
    of the past, "men" is a group with a man in it and "others" is any other group.
    """
    pieces: dict[int, list[tuple[str, list[str]]]] = {}
    for start, _, (_, entry, tag, _, _) in dictionary.analyse(word):
        pieces.setdefault(start, []).append((entry.split(":")[0], tag.split(":")))
    # The dictionary cuts "chciałabym" into "chciała", "by" and "m".
    rest = [tag for start, items in pieces.items() if start > 0 for _, tag in items]
    would = any(tag[0] == "part" for tag in rest)
    person = next((PERSONS[tag[2]] for tag in rest if tag[0] == "aglt"), "3")
    found: dict[str, set[str]] = {}
    for lemma, (kind, *parts) in pieces.get(0, []):
        if kind == "inf":
            name, aspect = "inf", parts[0]
        elif kind in ("fin", "impt", "bedzie"):
            number, who, aspect = parts[:3]
            present = kind == "fin" and aspect == "imperf"
            tense = "ask" if kind == "impt" else "present" if present else "future"
            name = f"{tense}:{number}:{PERSONS[who]}"
        elif kind == "praet":
            number, gender, aspect = parts[:3]
            group = GENDERS.get(f"{number}:{gender}", "others")
            name = f"{'would' if would else 'past'}:{number}:{group}:{person}"
        else:
            continue
        if (lemma, aspect) not in RARE_VERBS:
            found.setdefault(lemma, set()).update({name, f"{name}:{aspect}"})
    return found


def check_verb_exercises(file: SkillFile) -> None:
    """Every option is a real form of a verb, and only the accepted one is the form that we need.

    Endings must also belong to one verb. Whole words may differ: "robić" and "zrobić".
    """
    for exercise in file.choices:
        stem = exercise.before.split()[-1] if exercise.kind == "ending" else ""
        entries = {option: verb_forms(stem + option) for option in exercise.options}
        if exercise.kind == "ending":
            common = set.intersection(*(set(found) for found in entries.values()))
            entries = {
                option: {lemma: forms for lemma, forms in found.items() if lemma in common}
                for option, found in entries.items()
            }
        for option, found in entries.items():
            forms = set().union(*found.values())
            if file.skill in WITHOUT_FORM:
                report(bool(forms), exercise.id, option, *sorted(found))
                continue
            ok = bool(forms) and (exercise.form in forms) == (option in exercise.accepted)
            report(ok, exercise.id, stem + option, exercise.form, sorted(forms), *sorted(found))


def check_verb_rule(rule: RulePage) -> None:
    for conjugation in rule.conjugations:
        for table in conjugation.verbs:
            for person, text in zip(conjugation.persons, table.forms, strict=True):
                [form] = marked_words(text)
                found = verb_forms(form)
                forms = set().union(*(found.get(verb, set()) for verb in table.verb.split(", ")))
                report(person.form in forms, rule.name, table.verb, form, person.form)
    for example in rule.examples:
        check_verb_example(rule.name, example.text)


def check_verb_example(name: str, text: str) -> None:
    for word in marked_words(text):
        found = verb_forms(word)
        report(bool(found), name, word, *(f"{lemma} {sorted(f)}" for lemma, f in found.items()))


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
        elif topic.code.startswith(VERBS) and topic.code not in AROUND_VERBS:
            check_verb_example(topic.name, topic.example.text)
        else:
            check_known(topic.name, topic.example.text)


def readings(word: str) -> set[str]:
    """Everything a noun or an adjective can be here, for example "sg:acc" or "sg:nom:f"."""
    found = set()
    for _, _, (_, _, tag, _, _) in dictionary.analyse(word):
        kind, *parts = tag.split(":")
        if kind not in ("subst", "adj", "ppas") or len(parts) < 3:
            continue
        for number in parts[0].split("."):
            for case in parts[1].split("."):
                if kind == "subst":
                    found.add(f"{number}:{case}")
                else:
                    found.update(f"{number}:{case}:{gender}" for gender in parts[2].split("."))
    return found


# Letters, and words of any kind: the dictionary only has to know them.
SOUNDS = "pl.sounds."
PHRASES = {
    "pl.words.start",
    "pl.words.first",
    "pl.words.signs",
    "pl.words.ask",
    "pl.words.day",
    "pl.words.messages",
    "pl.words.phone",
    "pl.words.invite",
    "pl.words.feelings",
    "pl.words.discussion",
    "pl.words.letter",
    "pl.words.story",
}


def check_known(name: str, text: str) -> None:
    # A name that the dictionary does not have.
    text = re.sub(r"[\[\]]", "", text).replace("Wi-Fi", "internet")
    ok = all(tag != "ign" for _, _, (_, _, tag, _, _) in dictionary.analyse(text))
    report(ok, name, text)


def check_words(page: WordPage) -> None:
    if page.skill in PHRASES:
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
            check_known(page.name, item.word)
        for word in marked_words(item.example.text):
            check_known(page.name, word)


def check_letters(page: LetterPage) -> None:
    for group in page.groups:
        for item in group.letters:
            check_known(page.name, item.example.text)


def check_sounds(file: SkillFile) -> None:
    """A wrong option is often a wrong spelling, so only the right one has to be a word."""
    for exercise in file.choices:
        if len(exercise.solution) > 1:
            check_known(exercise.id, exercise.solution)
        if exercise.say:
            check_known(exercise.id, exercise.say)


def check_number_exercises(file: SkillFile) -> None:
    """An option is right exactly when it has the form from the file. Without a form, for example
    for a preposition or a plain number, the words only have to exist."""
    for exercise in file.choices:
        stem = exercise.before.split()[-1] if exercise.kind == "ending" else ""
        for option in exercise.options:
            check_known(exercise.id, stem + option)
            if exercise.form:
                found = readings(stem + option)
                is_right = exercise.form in found
                ok = is_right == (option in exercise.accepted)
                report(ok, exercise.id, stem + option, exercise.form, sorted(found))


def check_number_rule(rule: RulePage) -> None:
    for example in rule.examples:
        check_known(rule.name, example.text)
    for row in (row for table in rule.tables for row in table.rows):
        check_known(rule.name, f"{row.base or ''} {row.form}")


def check_word_exercises(file: SkillFile) -> None:
    """All options must fit the phrase, so that only the meaning decides."""
    for exercise in file.choices:
        if exercise.kind == "reply":
            for text in (exercise.say or "", *exercise.options):
                check_known(exercise.id, text)
            continue
        if file.skill in PHRASES:
            # A wrong ending is a wrong spelling here, so only the right one is a word.
            check_known(exercise.id, exercise.solution)
            if exercise.kind == "word":
                for option in exercise.options:
                    check_known(exercise.id, option)
            continue
        common = set.intersection(*(readings(word) for word in exercise.options))
        are_verbs = all("inf" in set().union(*verb_forms(x).values()) for x in exercise.options)
        report(bool(common) or are_verbs, exercise.id, *exercise.options, sorted(common)[:4])


def check_text(name: str, texts: list[str]) -> None:
    unknown = {
        word
        for text in texts
        # A gap is not a word.
        for _, _, (word, _, tag, _, _) in dictionary.analyse(text.replace("_", ""))
        # "A" to "H" name the pieces of a task.
        if tag == "ign" and not (len(word) == 1 and word.isupper())
    }
    report(not unknown, name, *sorted(unknown))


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
                check_text(f"{practice.part} {name}", texts)
        for test, part in ((item, part) for item in page.tests for part in item.parts):
            for task in part.tasks:
                texts = [line.text for line in task.lines]
                for item in task.questions:
                    texts += [item.text, *item.options, item.answer, *item.also]
                check_text(f"test {test.id} {part.part} {task.id}", texts)


def check_levels(content: Content) -> None:
    for page in content.levels:
        name = f"level {page.level}"
        check_text(name, [item.example for group in page.groups for item in group.items])
        for prompt in page.prompts:
            texts = [prompt.task, *prompt.points, *prompt.sample]
            check_text(f"{name} {prompt.id}", texts + [phrase.text for phrase in prompt.phrases])
        for area in page.areas:
            for task in area.tasks:
                texts = [line.text for line in task.lines]
                for item in task.questions:
                    texts += [item.text, *item.options, item.answer, *item.also]
                check_text(f"{name} {area.code} {task.id}", texts)


NO_MARKS = str.maketrans("", "", "[]")


def check_comparisons(content: Content) -> None:
    """Every form is in its case, and it is a form of the word that is compared."""
    for item in content.comparisons:
        for word in item.words:
            check_text(f"compare {word.word}", [re.sub(r"[\[\]]", "", x.text) for x in word.forms])
            for cue, form in zip(item.cues, word.forms, strict=True):
                shown = re.search(r"(\w*)\[(\w*)\]", form.text)
                found = cases_of("".join(shown.groups()) if shown else "", "sg")
                # The dictionary tells homonyms apart: "brat:Sm1".
                cases = set().union(
                    *(found[lemma] for lemma in found if lemma.split(":")[0] == word.word)
                )
                case = CASE_TAGS[cue.topic]
                report(case in cases, "compare", word.word, form.text, case, sorted(cases))


def check_tenses(content: Content) -> None:
    """Every form belongs to the verb, to its tense and to its person."""
    names = {"past": "past", "now": "present", "future": "future", "would": "would"}
    for page in content.tenses:
        for verb in page.verbs:
            for tense, item in zip(page.tenses, verb.tenses, strict=True):
                check_text(f"tenses {verb.verb}", [item.example.text.translate(NO_MARKS)])
                for place, texts in enumerate(item.forms):
                    number, person = ("sg", "pl")[place // 3], str(place % 3 + 1)
                    for text in texts:
                        [form] = marked_words(text)
                        lemmas = ["być"] if " " in text else verb.verb.split(", ")
                        found = verb_forms(form)
                        forms = set().union(*(found.get(lemma, set()) for lemma in lemmas))
                        ok = any(
                            (parts := name.split(":"))[:2] == [names[tense.place], number]
                            and person in parts
                            for name in forms
                        )
                        report(ok, "tenses", verb.verb, tense.name, text, sorted(forms))


def check_sheets(content: Content) -> None:
    for item in content.comparisons:
        for row in item.sheet.rows if item.sheet else []:
            check_text(f"sheet {row.topic}", [row.signals])
            for number, forms in (("sg", row.singular), ("pl", row.plural)):
                for form in forms:
                    found = cases_of(re.sub(r"[\[\]]", "", form), number)
                    case = CASE_TAGS[row.topic]
                    cases = set().union(*found.values())
                    report(case in cases, "sheet", number, form, case, sorted(cases))


def check_stories(content: Content) -> None:
    for story in content.stories:
        check_text(story.story, [step.text for step in story.steps])
        for step in story.steps:
            if isinstance(step, StoryAnswer) and step.options:
                stem = step.before.split(" ")[-1]
                check_text(f"{story.story} options", [stem + option for option in step.options])


def check_sentences(file: SkillFile) -> None:
    case = CASE_TAGS.get(file.skill)
    for exercise in file.sentences:
        texts = [*exercise.accepted, *exercise.extra, exercise.wrong or "", exercise.hint or ""]
        check_text(exercise.id, texts)
        if case is None or exercise.wrong is None:
            continue
        # The corrected word is in the case of the topic, and the wrong one is not.
        words = zip(words_of(exercise.wrong), words_of(exercise.solution), strict=True)
        [(shown, right)] = [pair for pair in words if pair[0] != pair[1]]
        # "Zdjęcia" is the genitive of one photo, and "zdjęć" of many.
        needed = {f"{number}:{case}" for number in NUMBERS}
        found = [
            {x.rsplit(":", 1)[0] if x.count(":") > 1 else x for x in readings(word)}
            for word in (shown, right)
        ]
        report(bool(needed & (found[1] - found[0])), exercise.id, shown, "->", right, case)


def check_keys(content: Content) -> None:
    """The words of the keys are shown as in a dictionary, so each one must be an entry there.
    "Owoce" is known in the plural."""
    for file in content.keys:
        for key in file.keys:
            for text in [
                key.guess.word,
                *(pair.word for pair in key.pairs + key.opens + key.exceptions),
            ]:
                word = text.replace("[", "").replace("]", "")
                entries = {item[2][1].split(":")[0] for item in dictionary.analyse(word)}
                is_plural = any("nom" in cases for cases in cases_of(word, "pl").values())
                report(word in entries or is_plural, key.code, word)


def main() -> int:
    content = read_content(get_settings().content_dir, "pl")
    for course in content.courses:
        check_course(course)
    for file in content.skills:
        if file.skill in CASE_TAGS:
            check_exercises(file, CASE_TAGS[file.skill])
        elif file.skill.startswith(WITH_TABLES):
            check_number_exercises(file)
        elif file.skill.startswith(VERBS):
            check_verb_exercises(file)
        elif file.skill.startswith(SOUNDS):
            check_sounds(file)
        else:
            check_word_exercises(file)
        check_sentences(file)
    for rule in content.rules:
        if rule.skill.startswith(WITH_TABLES):
            check_number_rule(rule)
        elif rule.skill.startswith(VERBS):
            check_verb_rule(rule)
        else:
            check_rule(rule, CASE_TAGS[rule.skill])
    for page in content.words:
        check_words(page)
    for letters in content.letters:
        check_letters(letters)
    check_exam_texts(content)
    check_levels(content)
    check_comparisons(content)
    check_sheets(content)
    check_tenses(content)
    check_stories(content)
    check_keys(content)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
