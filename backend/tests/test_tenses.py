import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.config import get_settings
from app.content import TensesPage, read_content


def test_verbs_stand_on_a_line_of_tenses(client: TestClient) -> None:
    sections = client.get("/api/home").json()["sections"]
    [verbs] = [section for section in sections if section["has_tenses"]]
    assert verbs["code"] == "pl.verbs"

    page = client.get("/api/sections/pl.verbs/tenses").json()
    assert [item["place"] for item in page["tenses"]] == [
        "past",
        "past",
        "now",
        "future",
        "future",
        "would",
    ]
    read = page["verbs"][0]
    assert read["tenses"][0]["forms"][0] == ["czyta[łem]", "czyta[łam]"]
    assert read["tenses"][4]["forms"][0] == ["przeczyta[m]"]


def test_other_sections_have_no_tenses(client: TestClient) -> None:
    assert client.get("/api/sections/pl.cases/tenses").status_code == 404
    # Another language is not open for this user.
    assert client.get("/api/sections/de.verbs/tenses").status_code == 404


def test_every_language_shows_its_tenses() -> None:
    content = read_content(get_settings().content_dir)
    assert {page.section for page in content.tenses} == {
        "pl.verbs",
        "de.verbs",
        "es.verbs",
        "fr.verbs",
    }


def test_a_form_for_every_person_is_needed() -> None:
    page = read_content(get_settings().content_dir, "pl").tenses[0].model_dump()
    page["verbs"][0]["tenses"][0]["forms"].pop()
    with pytest.raises(ValidationError, match="a form for each person"):
        TensesPage.model_validate(page)
