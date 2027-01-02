"""Checking an answer. Pure functions: no database, no HTTP."""

import re
import unicodedata
from collections.abc import Iterable
from enum import StrEnum

# The only letters whose mark is not a separate sign in Unicode.
_WITHOUT_STROKE = str.maketrans("łø", "lo")


class Verdict(StrEnum):
    CORRECT = "correct"
    # Right letters, but the marks are missing: "kawe" for "kawę".
    MISSING_MARKS = "missing_marks"
    WRONG = "wrong"

    @property
    def is_correct(self) -> bool:
        return self is Verdict.CORRECT


# A phone types a curly apostrophe, and "œ" is not on most keyboards.
_TYPED = str.maketrans({"’": "'", "œ": "oe"})


def normalize(text: str) -> str:
    """Ignore letter case, extra spaces, the final full stop and how a sign was typed."""
    text = text.lower().translate(_TYPED)
    return re.sub(r"\s+", " ", text).strip().removesuffix(".").strip()


# Without the letters on the keyboard, Germans write "schoen" and "Strasse".
_SPELLED_OUT = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def without_marks(text: str) -> str:
    """ "kawę" gives "kawe", "schön" gives "schon". Works for any language in Latin letters."""
    letters = unicodedata.normalize("NFD", text)
    return "".join(c for c in letters if not unicodedata.combining(c)).translate(_WITHOUT_STROKE)


def words_of(sentence: str) -> list[str]:
    """The words without the signs around them: "Kasiu, gdzie jesteś?" has three."""
    return re.findall(r"[\w'’-]+", sentence)


def check_sentence(answer: str, accepted: Iterable[str]) -> Verdict:
    """The same check for a whole sentence. Commas and full stops are not what is learned here."""
    return check_answer(" ".join(words_of(answer)), [" ".join(words_of(x)) for x in accepted])


def check_answer(answer: str, accepted: Iterable[str], options: Iterable[str] = ()) -> Verdict:
    """Compare an answer with the accepted ones.

    `options` are the choices shown on the screen. Picking one of them is a deliberate choice,
    so it is never explained away as a forgotten mark.
    """
    given = normalize(answer)
    accepted_forms = {normalize(item) for item in accepted}
    if given in accepted_forms:
        return Verdict.CORRECT
    if given in {normalize(item) for item in options}:
        return Verdict.WRONG
    plain = {without_marks(form).replace("ß", "ss") for form in accepted_forms}
    spelled_out = {form.translate(_SPELLED_OUT) for form in accepted_forms}
    if given in plain | spelled_out:
        return Verdict.MISSING_MARKS
    return Verdict.WRONG
