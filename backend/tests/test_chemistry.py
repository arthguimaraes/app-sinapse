import re

import pytest

from app import chemistry
from app.answers import InvalidAnswer
from app.chemistry import composition, grade, group, period

ITEMS = {item.answer["key"]: item for item in chemistry.build_items()}


def test_every_item_accepts_its_own_answer():
    assert len(ITEMS) == len(chemistry.build_items())
    for item in ITEMS.values():
        if item.game_type == "elementle":
            assert chemistry.grade_guesses(item.answer, [item.answer["display"]]) == 1
            continue
        assert grade(item.answer, item.answer["display"]), item.payload


def test_periodic_table_position():
    expected = {1: (1, 1), 2: (1, 18), 5: (2, 13), 17: (3, 17), 26: (4, 8), 30: (4, 12),
                47: (5, 11), 57: (6, None), 72: (6, 4), 79: (6, 11), 118: (7, 18)}  # fmt: skip
    assert {n: (period(n), group(n)) for n in expected} == expected


def test_group_explanation_matches_the_answer():
    for key, item in ITEMS.items():
        if key.startswith("group:"):
            assert int(re.findall(r"\d+", item.explanation.split(". ", 1)[1])[-1]) == int(
                item.answer["display"]
            ) or f"somam {item.answer['display']}," in item.explanation


def test_molar_mass():
    assert composition("Ca3(PO4)2") == {"Ca": 3, "P": 2, "O": 8}
    assert chemistry.molar_mass("CO2") == pytest.approx(44.01, abs=0.01)
    key = ITEMS["mass:CO2"].answer
    assert grade(key, "44 g/mol") and grade(key, "44,01") and not grade(key, "28")


def test_reactions_are_balanced():
    for key, item in ITEMS.items():
        if not key.startswith("balance:"):
            continue
        left, right = (side.split("+") for side in key[8:].split("="))
        totals = {}
        signs = [1] * len(left) + [-1] * len(right)
        for sign, n, formula in zip(signs, item.answer["values"], left + right, strict=True):
            for atom, count in composition(formula).items():
                totals[atom] = totals.get(atom, 0) + sign * n * count
        assert set(totals.values()) == {0}, key


@pytest.mark.parametrize(
    ("key", "given", "correct"),
    [
        ("ion:Fe3", "[Ar]3d5", True),
        ("ion:Fe3", "1s2 2s2 2p6 3s2 3p6 3d5", True),
        ("ion:Fe3", "[Ar] 4s2 3d3", False),
        ("ion:Na1", "[Ne]", True),
        ("shells:Fe", "[Ar]3d64s2", True),
        ("shells:Zn", "[Ar] 3d¹⁰ 4s²", True),
        ("symbol:Na", "na", True),
        ("name_typed:N", "azoto", True),
        ("oxidation:Fe2O3", "3", True),
        ("balance:H2+O2=H2O", "2, 1, 2", True),
        ("balance:H2+O2=H2O", "4; 2; 4", False),
    ],
)
def test_accepted_forms(key, given, correct):
    assert grade(ITEMS[key].answer, given) is correct


@pytest.mark.parametrize(
    ("key", "given"),
    [("shells:Fe", "ferro"), ("shells:Fe", "[Na]3s1"), ("mass:CO2", "12+32"),
     ("balance:H2+O2=H2O", "2; 1")],
)  # fmt: skip
def test_unreadable(key, given):
    with pytest.raises(InvalidAnswer):
        grade(ITEMS[key].answer, given)


def test_elementle_clues():
    sodium = ITEMS["elementle:Na"].answer
    clue = chemistry.check_guess(sodium, "cloro")
    assert (clue["name"], clue["correct"]) == ("Cloro", False)
    assert [c["direction"] for c in clue["clues"]] == ["down", "down", "down", "equal"]
    assert [c["value"] for c in clue["clues"]] == ["17", "35,45", "17", "3"]
    uranium = chemistry.check_guess(sodium, "U")["clues"]
    assert uranium[2] == {"value": "—", "direction": "unknown"}
    assert chemistry.check_guess(sodium, "Na")["correct"]
    with pytest.raises(InvalidAnswer):
        chemistry.check_guess(sodium, "kriptonita")
