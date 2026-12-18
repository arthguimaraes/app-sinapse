import pytest

from app import nerdle
from app.answers import InvalidAnswer

KEY = {"values": ["12+35=47"]}


@pytest.mark.parametrize(
    ("expression", "result"), [("2+3*4", 14), ("20-6/2", 17), ("8/4/2", 1), ("5-9+6", 2)]
)
def test_order_of_operations(expression, result):
    assert nerdle.value(expression) == result


@pytest.mark.parametrize(
    "guess",
    ["12+35=48", "12+35", "1+1=2", "1234=1234", "47=12+35", "012+3=15", "8/0+1=10", "12+35=4a",
     "--12+3=9"],
)  # fmt: skip
def test_invalid_guess(guess):
    with pytest.raises(InvalidAnswer):
        nerdle.check_guess(KEY, guess)


def test_match():
    clue = nerdle.check_guess(KEY, "35+12=47")
    assert clue["boards"][0][2] == clue["boards"][0][7] == "correct"
    assert clue["boards"][0][0] == "present"
    assert nerdle.grade_guesses(KEY, ["35+12=47", "12+35=47"]) == pytest.approx(0.9)
    assert nerdle.grade_guesses(KEY, ["35+12=47"] * 6) == 0


def test_items_are_winnable():
    items = nerdle.build_items()
    assert len(items) == nerdle.ITEMS
    for item in items:
        assert nerdle.grade_guesses(item.answer, item.answer["values"]) == 1
