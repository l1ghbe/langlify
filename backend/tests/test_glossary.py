import re
from collections.abc import Iterator
from typing import Any

from fastapi.testclient import TestClient

from app.config import REPO_ROOT
from app.content import glossary_of, read_content

CONTENT = REPO_ROOT / "content"


def _examples(item: Any) -> Iterator[str]:
    """Phrases with a translation, wherever they stand on a page."""
    if isinstance(item, dict):
        if isinstance(item.get("text"), str) and "translation" in item:
            yield item["text"]
        for value in item.values():
            yield from _examples(value)
    elif isinstance(item, list):
        for value in item:
            yield from _examples(value)


def _phrases(language: str) -> Iterator[str]:
    content = read_content(CONTENT, language)
    for file in [*content.skills, *content.more]:
        for choice in file.choices:
            yield choice.before + choice.accepted[0] + choice.after
            yield choice.say or ""
        for sentence in file.sentences:
            yield from sentence.accepted
    for page in [*content.pages, *content.tenses]:
        yield from _examples(page.model_dump())
    for story in content.stories:
        for step in story.model_dump()["steps"]:
            answer = (step.get("accepted") or [""])[0]
            yield step.get("text") or step.get("before", "") + answer + step.get("after", "")


def test_every_word_of_every_phrase_has_a_meaning() -> None:
    languages = [path.parent.name for path in CONTENT.glob("*/glossary.json")]
    assert languages
    for language in languages:
        glossary = glossary_of(language)
        assert glossary
        assert glossary.language == language
        used = {
            word.lower()
            for phrase in _phrases(language)
            for word in re.findall(r"[^\W\d_]+", re.sub(r"[\[\]]", "", phrase))
        }
        assert used - set(glossary.words) - set(glossary.names) == set()
        assert not set(glossary.words) & set(glossary.names)


def test_meanings_come_in_the_language_of_explanations(client: TestClient) -> None:
    went = client.get("/api/languages/de/words").json()["ging"]
    assert went == {"meaning": "шёл, пошёл", "base": "gehen"}
    coffee = client.get("/api/languages/pl/words").json()["kawę"]
    assert coffee == {"meaning": "кофе", "base": "kawa"}
    assert client.get("/api/languages/es/words").json() == {}
    assert client.get("/api/languages/yy/words").status_code == 404
