from fastapi.testclient import TestClient

from app.config import get_settings
from app.content import read_content


def test_the_rule_is_hidden_until_a_guess(client: TestClient) -> None:
    keys = client.get("/api/keys").json()
    assert client.get("/api/home").json()["keys"] == {"found": 0, "total": len(keys)}
    first = keys[0]
    assert first["found"] is None

    url = f"/api/keys/{first['code']}/guess"
    wrong = client.post(url, json={"answer": "мышь"}).json()
    assert (wrong["is_right"], wrong["found"]["answer"]) == (False, "муж")
    # Found after a wrong guess too, and only once.
    assert client.post(url, json={"answer": "муж"}).json()["is_right"]
    assert client.get("/api/keys").json()[0]["found"]["sign"] == "ą ę"
    assert client.get("/api/home").json()["keys"]["found"] == 1


def test_keys_follow_the_language_that_the_user_knows(client: TestClient) -> None:
    russian = client.get("/api/keys").json()[0]["code"]
    client.patch("/api/me", json={"base_language": "en"})
    english = client.get("/api/keys").json()
    assert english[0]["options"] == ["wall", "will", "villa"]
    assert client.post(f"/api/keys/{russian}/guess", json={"answer": "a"}).status_code == 404
    assert client.post("/api/keys/nope/guess", json={"answer": "a"}).status_code == 404


def test_the_right_answer_is_not_always_in_the_same_place() -> None:
    for file in read_content(get_settings().content_dir).keys:
        places = {key.guess.options.index(key.guess.answer) for key in file.keys}
        assert places == {0, 1, 2}, file.known


def test_a_word_is_never_both_an_example_and_an_exception() -> None:
    for file in read_content(get_settings().content_dir).keys:
        for key in file.keys:
            follows = {pair.word for pair in key.pairs + key.opens} | {key.guess.word}
            assert not follows & {pair.word for pair in key.exceptions}, key.code
