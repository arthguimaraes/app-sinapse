import re

import pytest

from app import history
from app.answers import InvalidAnswer
from app.geography import grade_quiz

ITEMS = history.build_items()


@pytest.mark.parametrize(
    ("year", "expected"),
    [(1, "I"), (100, "I"), (101, "II"), (1900, "XIX"), (1901, "XX"), (2000, "XX"), (2001, "XXI"),
     (-1, "I a.C."), (-100, "I a.C."), (-101, "II a.C."), (-490, "V a.C.")],
)  # fmt: skip
def test_century(year, expected):
    assert history.century(year) == f"século {expected}"


def test_events_are_usable():
    names = [e["name"] for e in history.EVENTS]
    assert len(names) == len(set(names)) > 300
    years = [e["year"] for e in history.EVENTS]
    assert years == sorted(years)
    for event in history.EVENTS:
        assert event["year"] <= event["end"]
        assert len(event["name"]) <= 100  # limite da resposta na API
        assert not re.search(r"\d{3}", event["name"]), "o nome entrega a data"


def test_every_item_accepts_its_own_answer():
    assert len({i.answer["key"] for i in ITEMS}) == len(ITEMS)
    for item in ITEMS:
        values, payload = item.answer["values"], item.payload
        if item.game_type == "linha_do_tempo":
            assert history.grade_order(item.answer, values) == 1
            assert sorted(payload["cards"]) == sorted(values)
            assert payload["cards"] != values
        elif item.game_type == "que_seculo":
            assert history.grade_scale(item.answer, values[0]) == 1
            assert values[0] in payload["scale"]
        else:
            assert grade_quiz(item.answer, values[0])
            assert values[0] in payload["options"]
            assert len(set(payload["options"])) == (2 if item.game_type == "quem_veio_antes" else 4)


def test_only_one_option_matches_the_year():
    by_name = {e["name"]: e for e in history.EVENTS}
    for item in ITEMS:
        if item.answer["key"].startswith("event:"):
            right = by_name[item.answer["display"]]["year"]
            assert [by_name[o]["year"] for o in item.payload["options"]].count(right) == 1


def test_scale_grade_falls_with_distance():
    century, decade = {"values": ["século XIX"]}, {"values": ["década de 1880"]}
    assert history.grade_scale(century, "século XVIII") == pytest.approx(0.4)
    assert history.grade_scale(century, "século XVII") == 0
    assert history.grade_scale(decade, "década de 1890") == pytest.approx(0.7)
    assert history.grade_scale(decade, "década de 1500") == 0
    for given in ("século XL", "década de 1880", ["século XIX"]):
        with pytest.raises(InvalidAnswer):
            history.grade_scale(century, given)


def test_order_grade_gives_nothing_for_chance():
    answer = {"values": ["a", "b", "c", "d"]}
    assert history.grade_order(answer, ["b", "a", "c", "d"]) == pytest.approx(2 / 3)
    assert history.grade_order(answer, ["b", "a", "d", "c"]) == pytest.approx(1 / 3)
    assert history.grade_order(answer, ["d", "c", "b", "a"]) == 0
    for given in ("a", ["a", "b", "c"], ["a", "a", "c", "d"]):
        with pytest.raises(InvalidAnswer):
            history.grade_order(answer, given)
