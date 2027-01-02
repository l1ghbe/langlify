import pytest

from app.domain.answers import Verdict, check_answer, check_sentence


@pytest.mark.parametrize("answer", ["Poproszę kawę.", "poproszę kawę", "  Poproszę   kawę "])
def test_ignores_case_spaces_and_full_stop(answer: str) -> None:
    assert check_answer(answer, ["Poproszę kawę."]) is Verdict.CORRECT


def test_missing_polish_marks_are_not_correct() -> None:
    verdict = check_answer("Poprosze kawe", ["Poproszę kawę."])
    assert verdict is Verdict.MISSING_MARKS
    assert not verdict.is_correct


def test_missing_marks_are_found_in_any_language() -> None:
    assert check_answer("schon", ["schön"]) is Verdict.MISSING_MARKS
    assert check_answer("schoen", ["schön"]) is Verdict.MISSING_MARKS
    assert check_answer("strasse", ["Straße"]) is Verdict.MISSING_MARKS
    assert check_answer("lodka", ["łódka"]) is Verdict.MISSING_MARKS


@pytest.mark.parametrize(
    ("answer", "right"),
    [("wstaje", "wstaję"), ("żołty", "żółty"), ("Grösse", "Größe"), ("Große", "Größe")],
)
def test_one_forgotten_mark_is_enough(answer: str, right: str) -> None:
    sentence = f"Łódka i {right}."
    assert check_answer(answer, [right]) is Verdict.MISSING_MARKS
    assert check_sentence(f"Łódka i {answer}", [sentence]) is Verdict.MISSING_MARKS


@pytest.mark.parametrize(("answer", "right"), [("źółty", "żółty"), ("każę", "kaze"), ("ją", "je")])
def test_another_mark_is_not_a_forgotten_one(answer: str, right: str) -> None:
    assert check_answer(answer, [right]) is Verdict.WRONG


def test_a_letter_and_its_mark_can_be_two_signs() -> None:
    assert check_answer("kawe\u0328", ["kawę"]) is Verdict.CORRECT


def test_another_ending_is_wrong() -> None:
    assert check_answer("Poproszę kawą", ["Poproszę kawę."]) is Verdict.WRONG


def test_choosing_an_option_is_never_a_forgotten_mark() -> None:
    assert check_answer("a", ["ą"], options=["a", "ą"]) is Verdict.WRONG


@pytest.mark.parametrize("answer", ["J'ai une sœur", "J’ai une sœur", "j’ai une soeur"])
def test_phone_apostrophes_and_joined_letters_are_not_mistakes(answer: str) -> None:
    assert check_answer(answer, ["J'ai une sœur."]) is Verdict.CORRECT
    assert check_sentence(answer, ["J'ai une sœur."]) is Verdict.CORRECT
