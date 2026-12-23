"""How the built interface is sent: small, and only once."""

from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import InterfaceFiles


@pytest.fixture
def files(tmp_path: Path) -> TestClient:
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "index-abc.js").write_text("let a;")
    (tmp_path / "index.html").write_text("<title></title>")
    app = FastAPI()
    app.mount("/", InterfaceFiles(directory=tmp_path, html=True))
    return TestClient(app)


def test_a_file_with_a_hash_in_its_name_is_kept_for_ever(files: TestClient) -> None:
    assert "immutable" in files.get("/assets/index-abc.js").headers["Cache-Control"]


@pytest.mark.parametrize("address", ["/", "/pl/case/genitive"])
def test_the_page_is_always_asked_for_again(files: TestClient, address: str) -> None:
    answer = files.get(address)
    assert answer.status_code == 200
    assert answer.headers["Cache-Control"] == "no-cache"


def test_a_missing_file_is_not_the_page(files: TestClient) -> None:
    assert files.get("/assets/old.js").status_code == 404


def test_a_long_answer_is_compressed(client: TestClient) -> None:
    assert client.get("/api/home").headers["Content-Encoding"] == "gzip"
