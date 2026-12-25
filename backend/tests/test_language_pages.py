from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.content import read_content

CONTENT = Path(__file__).parents[2] / "content"


def test_a_page_tells_about_the_language(client: TestClient) -> None:
    page = client.get("/api/languages/pl").json()
    assert (page["name"], page["title"]) == ("polski", "Польский")
    assert len(page["numbers"]) == 3
    assert all(link["url"].startswith("https://") for link in page["links"])
    assert client.get("/api/languages/yy").status_code == 404


def test_the_list_of_languages_has_flags(client: TestClient) -> None:
    flags = {item["code"]: item["flag"] for item in client.get("/api/languages").json()}
    assert [band["color"] for band in flags["pl"]["bands"]] == ["#FFFFFF", "#D4213D"]
    assert len(flags["de"]["bands"]) == 3
    assert [band["size"] for band in flags["es"]["bands"]] == [1, 2, 1]


def test_a_language_cannot_go_without_its_page(tmp_path: Path) -> None:
    course = (CONTENT / "de/course.json").read_text(encoding="utf-8")
    (tmp_path / "de").mkdir()
    (tmp_path / "de/course.json").write_text(course, encoding="utf-8")
    with pytest.raises(ValueError, match="exactly one page about it"):
        read_content(tmp_path)
