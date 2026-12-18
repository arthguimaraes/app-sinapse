import pytest

from app import compare
from app.geography import grade_quiz


@pytest.mark.parametrize("game", list(compare.PROPERTIES))
@pytest.mark.parametrize("level", range(1, 9))
def test_pairs_are_right_and_within_the_level(game, level):
    low, high = compare.BANDS[level - 1]
    for _ in range(100):
        item = compare.generate(game, "quimica", compare.level_rating(level))
        assert item.rating == compare.level_rating(level)
        prop = next(
            p for p in compare.PROPERTIES[game] if item.payload["prompt"].startswith(p.question)
        )
        big = item.answer["display"]
        small = next(name for name in item.payload["options"] if name != big)
        assert low <= prop.values[big] / prop.values[small] < high
        assert grade_quiz(item.answer, big) and not grade_quiz(item.answer, small)


def test_close_populations_are_never_compared():
    population = compare.PROPERTIES["maior_menor_paises"][0]
    assert population.min_ratio == 1.25
