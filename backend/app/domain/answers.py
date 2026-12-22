"""Checking an answer. Pure functions: no database, no HTTP."""

import re
from collections.abc import Iterable
from enum import StrEnum

_POLISH_TO_PLAIN = str.maketrans("ąćęłńóśźż", "acelnoszz")


class Verdict(StrEnum):
    CORRECT = "correct"
    # Right letters, but the Polish marks are missing: "kawe" for "kawę".
    MISSING_MARKS = "missing_marks"
    WRONG = "wrong"

    @property
    def is_correct(self) -> bool:
        return self is Verdict.CORRECT


def normalize(text: str) -> str:
    """Ignore letter case, extra spaces and the final full stop."""
    return re.sub(r"\s+", " ", text).strip().removesuffix(".").strip().lower()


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
    if given in {form.translate(_POLISH_TO_PLAIN) for form in accepted_forms}:
        return Verdict.MISSING_MARKS
    return Verdict.WRONG
