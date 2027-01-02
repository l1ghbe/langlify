from datetime import timedelta
from typing import Any

from fastapi.testclient import TestClient
from sqlalchemy import Connection
from sqlalchemy.orm import Session

from app.config import get_settings
from app.content import read_content
from app.services.reports import list_reports
from tests.conftest import Clock

SKILL = "/api/skills/pl.case.accusative"
FIRST = "pl-acc-001"


def answer(client: TestClient, ending: str) -> dict[str, Any]:
    response = client.post(f"/api/exercises/{FIRST}/attempts", json={"answer": ending})
    assert response.status_code == 201
    result: dict[str, Any] = response.json()
    return result


def state(client: TestClient) -> str:
    exercises = client.get(SKILL).json()["exercises"]
    return str(next(item["state"] for item in exercises if item["id"] == FIRST))


def test_solution_is_not_sent_before_the_answer(client: TestClient) -> None:
    exercise = client.get(SKILL).json()["exercises"][0]
    assert set(exercise) == {
        "id",
        "skill",
        "topic",
        "kind",
        "before",
        "after",
        "options",
        "say",
        "tiles",
        "wrong",
        "hint",
        "translation",
        "is_translation_hidden",
        "state",
        "page",
    }
    assert exercise["say"] is None


def test_the_first_steps_can_be_heard(client: TestClient) -> None:
    code = "pl.sounds.alphabet"
    page = client.get(f"/api/skills/{code}/rule").json()
    assert page["kind"] == "letters"
    # 32 letters, and three that only foreign words have.
    assert [len(group["letters"]) for group in page["groups"]] == [32, 3]
    [first, *_] = client.get(f"/api/skills/{code}").json()["exercises"]
    assert (first["kind"], first["say"], first["page"]) == ("sound", "woda", "letters")
    result = client.post(f"/api/exercises/{first['id']}/attempts", json={"answer": "w"}).json()
    assert result["solution"] == "woda"


def test_correct_answer(client: TestClient) -> None:
    assert state(client) == "new"
    result = answer(client, "ę")
    assert result["verdict"] == "correct"
    assert result["solution"] == "Poproszę kawę."
    assert result["returns_in_days"] == 7
    assert state(client) == "waiting"


def test_a_typed_word_may_be_another_right_one(client: TestClient) -> None:
    url = "/api/exercises/pl-lna-005/attempts"
    verdicts = [
        client.post(url, json={"answer": word}).json()["verdict"]
        for word in ("bo", "Ponieważ", "więc")
    ]
    assert verdicts == ["correct", "correct", "wrong"]


def test_mistake_is_explained_and_comes_back(client: TestClient, clock: Clock) -> None:
    result = answer(client, "a")
    assert result["verdict"] == "wrong"
    assert "как в словаре" in result["reason"]
    assert result["returns_in_days"] == 1
    # Repeated at the end of this practice, even when the page was loaded again.
    assert state(client) == "again"
    answer(client, "ę")
    assert state(client) == "waiting"

    clock.now += timedelta(days=1)
    assert state(client) == "due"
    answer(client, "ę")
    assert state(client) == "waiting"

    clock.now += timedelta(days=7)
    answer(client, "ę")
    clock.now += timedelta(days=30)
    answer(client, "ę")
    assert state(client) == "done"


def test_right_answer_a_minute_later_still_comes_back_tomorrow(
    client: TestClient, clock: Clock
) -> None:
    answer(client, "a")
    clock.now += timedelta(minutes=1)
    result = answer(client, "ę")
    assert result["verdict"] == "correct"
    assert result["returns_in_days"] == 1

    clock.now += timedelta(days=1)
    assert state(client) == "due"


def test_language_changes_texts_but_not_progress(client: TestClient) -> None:
    answer(client, "ę")
    me = client.patch("/api/me", json={"base_language": "en"}).json()
    assert me["ui_language"] == "en"
    assert client.get(SKILL).json()["exercises"][0]["translation"] == "A coffee, please."
    assert state(client) == "waiting"


def test_unknown_items_and_foreign_hosts_are_rejected(client: TestClient) -> None:
    assert client.get("/api/skills/nope").status_code == 404
    assert client.post("/api/exercises/nope/attempts", json={"answer": "a"}).status_code == 404
    assert client.get("/api/me", headers={"host": "evil.example"}).status_code == 400


def test_security_headers(client: TestClient) -> None:
    headers = client.get("/api/health").headers
    assert "frame-ancestors 'none'" in headers["content-security-policy"]


def test_rule_page_follows_the_language(client: TestClient) -> None:
    rule = client.get(f"{SKILL}/rule").json()
    assert rule["name"] == "biernik"
    assert rule["title"] == "Винительный падеж"
    assert rule["idea"]["example"]["text"] == "Piję kaw[ę]."

    client.patch("/api/me", json={"base_language": "en"})
    assert client.get(f"{SKILL}/rule").json()["title"] == "Accusative case"
    assert client.get("/api/skills/nope/rule").status_code == 404


def test_home_shows_all_sections_and_progress(client: TestClient, clock: Clock) -> None:
    home = client.get("/api/home").json()
    [course] = read_content(get_settings().content_dir, "pl").courses
    assert [(section["code"], len(section["topics"])) for section in home["sections"]] == [
        (section.code, len(section.topics)) for section in course.sections
    ]
    parts = {
        part["code"]: {**part, "name": topic["name"]}
        for section in home["sections"]
        for topic in section["topics"]
        for part in topic["parts"]
    }
    first = next(
        parts[code]
        for level in home["levels"]
        for stage in level["stages"]
        for code in stage["parts"]
        if parts[code]["total"]
    )
    assert home["next_topic"] == {
        "code": first["code"],
        "name": first["name"],
        "is_started": False,
    }

    answer(client, "a")
    home = client.get("/api/home").json()
    topics = {topic["code"]: topic for section in home["sections"] for topic in section["topics"]}
    accusative = topics["pl.case.accusative"]
    assert (accusative["answered"], accusative["total"], accusative["due"]) == (1, 14, 0)
    # The topic left in the middle is offered before a new one.
    assert home["next_topic"]["name"] == "biernik"
    assert home["next_topic"]["is_started"]

    clock.now += timedelta(days=1)
    assert client.get("/api/home").json()["due"] == 1


def test_mistakes_of_all_topics_are_repeated_together(client: TestClient, clock: Clock) -> None:
    answer(client, "a")
    client.post("/api/exercises/pl-gen-001/attempts", json={"answer": "a"})
    assert client.get("/api/reviews/due").json() == []

    clock.now += timedelta(days=1)
    due = client.get("/api/reviews/due").json()
    assert [(item["id"], item["topic"]) for item in due] == [
        ("pl-acc-001", "biernik"),
        ("pl-gen-001", "dopełniacz"),
    ]


def test_what_was_right_comes_back_mixed_and_after_the_mistakes(
    client: TestClient, clock: Clock
) -> None:
    def right(skill: str) -> list[str]:
        """Answer everything in a topic. The word comes from the solution of a wrong try."""
        ids = [item["id"] for item in client.get(f"/api/skills/{skill}").json()["exercises"]]
        for exercise_id in ids:
            url = f"/api/exercises/{exercise_id}/attempts"
            payload = accepted[exercise_id]
            assert client.post(url, json={"answer": payload}).json()["verdict"] == "correct"
        return ids

    content = read_content(get_settings().content_dir, "pl")
    accepted = {item.id: item.accepted[0] for file in content.skills for item in file.exercises}
    right("pl.case.accusative")
    right("pl.case.genitive")
    clock.now += timedelta(days=6)
    client.post("/api/exercises/pl-loc-001/attempts", json={"answer": "?"})
    assert client.get("/api/reviews/due").json() == []

    clock.now += timedelta(days=1)
    home = client.get("/api/home").json()
    assert (home["due"], home["due_now"]) == (29, 20)
    due = [item["skill"] for item in client.get("/api/reviews/due").json()]
    assert len(due) == 20
    assert due[0] == "pl.case.locative"
    # Never one topic from beginning to end.
    assert set(due[1:3]) == {"pl.case.accusative", "pl.case.genitive"}


def test_a_hook_ties_a_word_that_was_met_to_a_known_one(client: TestClient, clock: Clock) -> None:
    assert client.get("/api/home").json()["hook"] is None
    exercise = client.get("/api/skills/pl.words.drinks").json()["exercises"][0]
    client.post(f"/api/exercises/{exercise['id']}/attempts", json={"answer": "?"})
    hook = client.get("/api/home").json()["hook"]
    assert (hook["word"], hook["code"]) == ("woda", "pl.words.drinks")
    assert hook["note"]
    # Another topic brings another word, one a day.
    exercise = client.get("/api/skills/pl.words.food").json()["exercises"][0]
    client.post(f"/api/exercises/{exercise['id']}/attempts", json={"answer": "?"})
    words = set()
    for _ in range(3):
        words.add(client.get("/api/home").json()["hook"]["word"])
        clock.now += timedelta(days=1)
    assert len(words) > 1


def test_a_word_topic_has_a_list_instead_of_a_rule(client: TestClient) -> None:
    page = client.get("/api/skills/pl.words.drinks/rule").json()
    assert page["kind"] == "words"
    assert (page["words"][0]["word"], page["words"][0]["meaning"]) == ("woda", "вода")

    exercise = client.get("/api/skills/pl.words.drinks").json()["exercises"][0]
    assert exercise["kind"] == "word"
    result = client.post(f"/api/exercises/{exercise['id']}/attempts", json={"answer": "herbatę"})
    assert result.json()["solution"] == "Wieczorem pijemy tylko herbatę."


def test_a_colour_has_three_forms_and_a_square_instead_of_a_gender(client: TestClient) -> None:
    red = client.get("/api/skills/pl.words.colours/rule").json()["words"][0]
    assert red["forms"] == ["czerwony", "czerwona", "czerwone"]
    assert red["swatch"] == "#d62828"
    assert red["gender"] is None


def test_a_topic_has_parts_and_the_roadmap_has_the_same_ones(client: TestClient) -> None:
    home = client.get("/api/home").json()
    assert [level["code"] for level in home["levels"]] == ["A0", "A1", "A2", "B1"]
    topics = {topic["code"]: topic for section in home["sections"] for topic in section["topics"]}
    genitive = topics["pl.case.genitive"]
    assert [(part["code"], part["level"]) for part in genitive["parts"]] == [
        ("pl.case.genitive", "A1"),
        ("pl.case.genitive.a2", "A2"),
        ("pl.case.genitive.b1", "B1"),
    ]
    assert "pl.case.genitive.a2" in home["levels"][2]["stages"][4]["parts"]


def test_the_next_topic_follows_the_chosen_level(client: TestClient) -> None:
    assert client.get("/api/me").json()["level"] is None
    assert client.get("/api/home").json()["next_topic"]["code"] == "pl.sounds.alphabet"

    assert client.patch("/api/me", json={"level": "A2"}).json()["level"] == "A2"
    assert client.get("/api/home").json()["next_topic"]["code"] == "pl.case.dative"
    # Changing something else does not reset it.
    assert client.patch("/api/me", json={"base_language": "en"}).json()["level"] == "A2"
    assert client.patch("/api/me", json={"level": "Z9"}).status_code == 422
    # A topic that was started below the chosen level does not pull the user back.
    client.post(f"/api/exercises/{FIRST}/attempts", json={"answer": "ę"})
    assert client.get("/api/home").json()["next_topic"]["code"] == "pl.case.dative"


def test_an_exam_is_a_goal_apart_from_the_level(client: TestClient) -> None:
    [exam] = client.get("/api/home").json()["exams"]
    assert (exam["code"], exam["level"]) == ("pl.exam.b1", "B1")

    me = client.patch("/api/me", json={"level": "B1", "exam": exam["code"]}).json()
    assert (me["level"], me["exam"]) == ("B1", "pl.exam.b1")
    # Another setting leaves the goal alone; null removes it, and the level stays.
    assert client.patch("/api/me", json={"base_language": "en"}).json()["exam"] == "pl.exam.b1"
    me = client.patch("/api/me", json={"exam": None}).json()
    assert (me["level"], me["exam"]) == ("B1", None)
    assert client.patch("/api/me", json={"exam": "nope"}).status_code == 422


def test_the_rule_of_a_verb_has_a_table_for_every_kind_of_verb(client: TestClient) -> None:
    rule = client.get("/api/skills/pl.verb.present/rule").json()
    assert (rule["singular"], rule["plural"]) == ([], [])
    assert [table["verb"] for table in rule["verbs"]][:4] == ["czytać", "robić", "pisać", "być"]
    first = rule["verbs"][0]["rows"][0]
    assert first == {"who": "я", "base": None, "form": "czyta[m]", "note": "ja"}


def test_a_whole_word_in_a_verb_topic_still_has_a_rule(client: TestClient) -> None:
    aspect = client.get("/api/skills/pl.verb.aspect").json()["exercises"][0]
    drinks = client.get("/api/skills/pl.words.drinks").json()["exercises"][0]
    assert (aspect["kind"], aspect["page"]) == ("word", "rule")
    assert (drinks["kind"], drinks["page"]) == ("word", "words")


def test_a_whole_sentence_is_the_answer(client: TestClient) -> None:
    items = client.get("/api/skills/pl.case.genitive").json()["exercises"][10:]
    assert [item["kind"] for item in items] == ["order", "order", "correct", "translate"]
    order, _, correct, translate = items
    assert "czasu" in order["tiles"] and "czas" in order["tiles"]
    assert correct["wrong"] == "Mam mało zdjęcia."
    assert translate["hint"]
    # Nothing that is sent before the answer gives it away.
    assert "zdjęć" not in str(correct) and "mojej" not in str(translate)

    def answer(item: dict[str, object], text: str) -> dict[str, object]:
        response = client.post(f"/api/exercises/{item['id']}/attempts", json={"answer": text})
        assert response.status_code == 201
        result: dict[str, object] = response.json()
        return result

    # Another order, no capital letter and no full stop.
    right = answer(order, "dzisiaj nie mam czasu")
    assert (right["verdict"], right["solution"]) == ("correct", "Nie mam dzisiaj czasu.")
    assert answer(order, "nie mam dzisiaj czas")["verdict"] == "wrong"
    assert answer(correct, "Mam mało zdjęć.")["verdict"] == "correct"
    assert answer(translate, "To samochod mojej siostry")["verdict"] == "missing_marks"


def test_the_plan_says_what_to_do_today_in_every_language(client: TestClient, clock: Clock) -> None:
    def plan(offset: int = 0) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = client.get(f"/api/home?offset={offset}").json()["plan"]
        return items

    def answer(code: str, count: int) -> int:
        """Some answers are right and some are wrong. How many are wrong?"""
        items = client.get(f"/api/skills/{code}").json()["exercises"][:count]
        verdicts = [
            client.post(f"/api/exercises/{item['id']}/attempts", json={"answer": "a"}).json()[
                "verdict"
            ]
            for item in items
        ]
        return count - verdicts.count("correct")

    # Nothing has been learned, so there is nothing to plan.
    assert plan() == []
    client.patch("/api/me", json={"level": "A1"})
    wrong = answer("pl.case.accusative", 4)
    [polish] = plan()
    left = polish["next_topic"].pop("left")
    assert left > 0
    assert polish == {
        "language": "pl",
        "level": "A1",
        "done": 4,
        "due": 0,
        "due_now": 0,
        "due_topics": [],
        "next_topic": {
            "topic": "pl.case.accusative",
            "name": "biernik",
            "level": "A1",
            "has_parts": polish["next_topic"]["has_parts"],
            "is_started": True,
        },
        "is_level_done": False,
        "is_enough": False,
    }

    # A look at another language is not a plan. The first answer in it is.
    client.patch("/api/me", json={"target_language": "de"})
    assert [item["language"] for item in plan()] == ["pl"]
    first = client.get("/api/home").json()["next_topic"]["code"]
    answer(first, 1)
    assert [(item["language"], item["done"]) for item in plan()] == [("de", 1), ("pl", 4)]

    # The mistakes come back tomorrow, in both languages at once. The day is the user's own:
    # 23:30 in UTC is already tomorrow in Warsaw.
    clock.now = clock.now.replace(hour=23, minute=30)
    assert [item["done"] for item in plan()] == [1, 4]
    assert [item["done"] for item in plan(-60)] == [0, 0]
    clock.now += timedelta(days=1)
    polish = plan()[1]
    assert (polish["due"], polish["due_topics"]) == (wrong, ["biernik"])
    assert polish["level"] == "A1"
    assert client.get("/api/home?offset=9999").status_code == 422


def test_the_home_screen_has_the_letters(client: TestClient) -> None:
    assert client.get("/api/home").json()["letters"] == "ąćęłńóśźż"


def test_a_day_has_an_end(client: TestClient) -> None:
    done = 0
    while done < 15:
        code = client.get("/api/home").json()["next_topic"]["code"]
        for item in client.get(f"/api/skills/{code}").json()["exercises"][: 15 - done]:
            client.post(f"/api/exercises/{item['id']}/attempts", json={"answer": "a"})
            done += 1
        [plan] = client.get("/api/home").json()["plan"]
        assert (plan["done"], plan["is_enough"]) == (done, done == 15)


def test_a_mistake_in_the_content_is_reported_once(
    client: TestClient, connection: Connection
) -> None:
    exercise = client.get(SKILL).json()["exercises"][0]["id"]
    for comment in ("first", "  second "):
        sent = {"exercise_id": exercise, "comment": comment}
        assert client.post("/api/reports", json=sent).status_code == 204
    with Session(connection) as session:
        assert [(item.exercise_id, item.comment) for item in list_reports(session)] == [
            (exercise, "second")
        ]
    unknown = {"exercise_id": "nope", "comment": "text"}
    assert client.post("/api/reports", json=unknown).status_code == 404
    empty = {"exercise_id": exercise, "comment": "  "}
    assert client.post("/api/reports", json=empty).status_code == 422


def test_a_word_without_an_ending_is_an_answer(client: TestClient) -> None:
    client.patch("/api/me", json={"target_language": "fr"})
    items = client.get("/api/skills/fr.verb.groups").json()["exercises"]
    [phrase] = [item for item in items if item["id"] == "fr-grp-004"]
    assert "" in phrase["options"]
    response = client.post("/api/exercises/fr-grp-004/attempts", json={"answer": ""})
    assert response.json()["verdict"] == "correct"


def test_nobody_is_asked_to_listen_without_a_recording(client: TestClient) -> None:
    polish = client.get("/api/skills/pl.words.about").json()["exercises"]
    assert "listen" in [item["kind"] for item in polish]
    client.patch("/api/me", json={"target_language": "fr"})
    french = client.get("/api/skills/fr.words.about").json()["exercises"]
    assert "listen" not in [item["kind"] for item in french]
    assert not any(item["is_translation_hidden"] for item in french if item["kind"] == "order")


def test_a_level_never_goes_to_the_language_of_another_tab(client: TestClient) -> None:
    client.patch("/api/me", json={"target_language": "de"})
    late = client.patch("/api/me", json={"language": "pl", "level": "A0"})
    assert (late.status_code, late.json()["detail"]) == (409, "another_language")
    assert client.get("/api/me").json()["level"] is None
    assert client.patch("/api/me", json={"language": "de", "level": "A1"}).status_code == 200
