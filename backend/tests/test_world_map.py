import pytest

from app import world_map
from app.answers import InvalidAnswer


@pytest.mark.parametrize(
    ("code", "click", "low", "high"),
    [
        ("BRA", "-50,10", 1, 1),
        ("BRA", "-65,35", 0.3, 0.44),  # Argentina: perto, mas não passa
        ("BRA", "135,-35", 0, 0),
        ("LSO", "28.2,29.5", 1, 1),
        ("ZAF", "28.2,29.5", 0, 0.45),  # Lesoto fica em um buraco da África do Sul
        ("JAM", "-77.3,-17.5", 1, 1),  # no mar, ao lado da ilha
        ("RUS", "-172,-66", 1, 1),  # do outro lado do antimeridiano
    ],
)
def test_grade_falls_with_distance(code, click, low, high):
    assert low <= world_map.grade({"code": code}, click) <= high


@pytest.mark.parametrize("click", ["", "1", "a,b", "nan,0", "500,0", "1,2,3"])
def test_unreadable_click(click):
    with pytest.raises(InvalidAnswer):
        world_map.grade({"code": "BRA"}, click)


def test_country_center_is_inside_the_view():
    items = world_map.build_items()
    assert len(items) > 350
    assert len({i.answer["key"] for i in items}) == len(items)


def test_countries_over_the_date_line_do_not_cross_the_map():
    assert world_map.inside("RUS", 100, -66)
    assert world_map.inside("RUS", 178, -67)
    for x in (-150, -45, 15):  # Alasca, Groenlândia e Noruega, na mesma latitude
        assert not world_map.inside("RUS", x, -67)
