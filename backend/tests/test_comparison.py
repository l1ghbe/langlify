from fastapi.testclient import TestClient


def test_one_word_goes_through_every_case(client: TestClient) -> None:
    sections = client.get("/api/home").json()["sections"]
    [cases] = [section for section in sections if section["has_comparison"]]
    assert cases["code"] == "pl.cases"

    comparison = client.get("/api/sections/pl.cases/comparison").json()
    assert [item["code"] for item in comparison["topics"]] == [
        topic["code"] for topic in cases["topics"]
    ]
    for word in comparison["words"]:
        assert len(word["forms"]) == 7
        # The first case is the word itself.
        assert word["word"] in word["forms"][0]["text"].replace("[", "").replace("]", "")


def test_a_section_may_have_nothing_to_compare(client: TestClient) -> None:
    assert client.get("/api/sections/pl.verbs/comparison").status_code == 404
    assert client.get("/api/sections/nope/comparison").status_code == 404


def test_all_endings_are_on_one_sheet(client: TestClient) -> None:
    sections = client.get("/api/home").json()["sections"]
    [cases] = [section for section in sections if section["has_sheet"]]
    assert cases["code"] == "pl.cases"

    sheet = client.get("/api/sections/pl.cases/comparison").json()["sheet"]
    assert [row["code"] for row in sheet["rows"]] == [topic["code"] for topic in cases["topics"]]
    assert sheet["rows"][3]["singular"] == ["kaw[ę]", "student[a]", "sklep[]", "okn[o]"]
