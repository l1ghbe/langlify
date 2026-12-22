"""Looks up every ending in the Morfeusz dictionary. Not part of the running app.

Run from backend/: uv run --group content python -m scripts.check_forms
"""

import sys

import morfeusz2

from app.config import get_settings
from app.content import read_content

CASE_TAGS = {"pl.case.accusative": "acc"}


def main() -> int:
    dictionary = morfeusz2.Morfeusz(expand_tags=True)
    problems = 0
    for file in read_content(get_settings().content_dir):
        case = CASE_TAGS[file.skill.code]
        for exercise in file.exercises:
            stem = exercise.before.split()[-1]
            for ending in exercise.options:
                word = stem + ending
                cases = {
                    value
                    for _, _, (_, _, tag, _, _) in dictionary.analyse(word)
                    for part in tag.split(":")[2:3]
                    if tag.startswith("subst:sg")
                    for value in part.split(".")
                }
                ok = (case in cases) == (ending in exercise.accepted) and bool(cases)
                problems += not ok
                print("ok " if ok else "BAD", exercise.id, word, sorted(cases))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
