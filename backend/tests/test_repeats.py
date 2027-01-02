import re
from collections.abc import Iterator
from typing import Any

import pytest

from app.config import REPO_ROOT
from app.content import read_content

CONTENT = REPO_ROOT / "content"


def _plain(text: str) -> str:
    return " ".join(re.sub(r"[^\w ]", "", text).lower().split())


def _texts(item: Any) -> Iterator[str]:
    if isinstance(item, dict):
        for value in item.values():
            yield from _texts(value)
    elif isinstance(item, list):
        for value in item:
            yield from _texts(value)
    elif isinstance(item, str):
        yield _plain(item)


@pytest.mark.parametrize("language", ["pl", "de", "es", "fr"])
def test_an_exercise_is_not_an_example_of_its_own_page(language: str) -> None:
    """Whoever has just read "Pomagam bratu" does not have to think about it again."""
    content = read_content(CONTENT, language)
    pages = {page.skill: set(_texts(page.model_dump())) for page in content.pages}
    repeated = []
    for file in [*content.skills, *content.more]:
        seen = pages.get(file.skill, set())
        phrases = [(x.id, x.before + x.accepted[0] + x.after) for x in file.choices]
        phrases += [(x.id, x.accepted[0]) for x in file.sentences]
        # One word is not a phrase: it is what the topic teaches.
        repeated += [id for id, text in phrases if " " in text and _plain(text) in seen]
    assert repeated == []
