"""More practice from what is already written: every word of a list becomes an exercise."""

import re
from hashlib import sha256

from app.content import ChoiceExercise, LocalizedText, Word, WordPage

OPTIONS = 4


def _gap(word: Word) -> tuple[str, str, str] | None:
    """ "Jem [chleb]." gives "Jem ", "chleb" and ".". A word in several pieces has no single gap."""
    found = re.fullmatch(r"([^\[\]]*)\[([^\[\]]+)\]([^\[\]]*)", word.example.text)
    if not found:
        return None
    before, form, after = found.groups()
    is_whole = not before[-1:].isalpha() and not after[:1].isalpha()
    return (before, form, after) if is_whole else None


def _likeness(word: Word, form: str, other: Word, other_form: str) -> tuple[bool, bool, int]:
    """The more a wrong word looks like the right one, the less the form alone gives away."""
    ending = 0
    while ending < min(len(form), len(other_form)) and form[-ending - 1] == other_form[-ending - 1]:
        ending += 1
    is_same_kind = (word.gender is None, word.forms is None) == (
        other.gender is None,
        other.forms is None,
    )
    return form[0].isupper() == other_form[0].isupper(), is_same_kind, min(ending, 2)


def _meaning(word: Word, form: str) -> LocalizedText:
    """ "chleb: хлеб", or "chleba (chleb): хлеб" for a changed form."""
    name = form if form.lower() == word.word.lower() else f"{form} ({word.word})"
    return LocalizedText(ru=f"{name}: {word.meaning.ru}.", en=f"{name}: {word.meaning.en}.")


def word_drill(page: WordPage) -> list[ChoiceExercise]:
    """The phrase from the list, with a gap for its word. The translation says which one."""
    gaps = [(word, gap) for word in page.words if (gap := _gap(word))]
    drill = []
    for word, (before, form, after) in gaps:
        key = f"{page.skill}:{word.word}"
        meanings = {word.meaning.ru, word.meaning.en}
        others = {
            other_form.lower(): (other, other_form)
            for other, (_, other_form, _) in gaps
            # Two words with one meaning would both be right.
            if other_form.lower() != form.lower()
            and other.word != word.word
            and not meanings & {other.meaning.ru, other.meaning.en}
        }
        ranked = sorted(
            others.values(),
            key=lambda item: (
                [-int(value) for value in _likeness(word, form, *item)],
                sha256(f"{key}:{item[1]}".encode()).digest(),
            ),
        )
        wrong = ranked[: OPTIONS - 1]
        if not wrong:
            continue
        options = [form, *(other_form for _, other_form in wrong)]
        options.sort(key=lambda option: sha256(f"{option}:{key}".encode()).digest())
        reason = _meaning(word, form)
        if word.note:
            reason = LocalizedText(
                ru=f"{reason.ru} {word.note.ru}", en=f"{reason.en} {word.note.en}"
            )
        drill.append(
            ChoiceExercise(
                # The words may move in the list, so the place is not a part of the name.
                id=f"{page.skill}.w-{sha256(key.encode()).hexdigest()[:8]}",
                kind="word",
                before=before,
                after=after,
                options=options,
                accepted=[form],
                translation=word.example.translation,
                reason=reason,
                mistakes={
                    other_form: _meaning(other, other_form) for other, other_form in wrong
                },
                checks=page.checks,
                human_reviewed=page.human_reviewed,
            )
        )
    return drill
