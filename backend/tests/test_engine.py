import random

import pytest

from app import engine


def test_elo_follows_the_spec():
    assert engine.expected_score(1000, 1000) == 0.5
    assert engine.expected_score(1000, 1000 - 147) == pytest.approx(0.70, abs=0.001)
    assert engine.target_rating(1000, 0.70) == pytest.approx(853, abs=1)
    assert [engine.k_player(n) for n in (0, 29, 30, 99, 100)] == [40, 40, 24, 24, 16]


def test_boxes():
    assert [engine.next_box(b, True) for b in range(6)] == [1, 2, 3, 4, 5, 5]
    assert [engine.next_box(b, False) for b in range(6)] == [1, 1, 1, 1, 2, 3]


@pytest.mark.parametrize(
    ("results", "target"),
    [
        ([], 0.70),
        ([True] * 4, 0.70),
        ([False] + [True] * 5, 0.60),
        ([False] * 2, 0.70),
        ([False] * 3, 0.80),
        ([False] * 3 + [True] * 2, 0.80),
        ([False] * 3 + [True] * 3, 0.70),
    ],
)
def test_streaks_move_the_target(results, target):
    assert engine.current_target(results) == target


def test_wrong_item_returns_after_three_others():
    history = [(1, False), (2, True), (3, False)]
    assert engine.retry_item_id(history) is None
    history.append((4, True))
    assert engine.retry_item_id(history) == 1
    history.append((1, True))
    assert engine.retry_item_id(history) is None
    history.append((5, True))
    assert engine.retry_item_id(history) == 3


def test_simulated_player_converges_to_target():
    rng = random.Random(1)
    skill, rating, hits = 1600, 1000, []
    for n in range(1000):
        item = engine.target_rating(rating, engine.TARGET)
        correct = rng.random() < engine.expected_score(skill, item)
        rating += engine.k_player(n) * (correct - engine.expected_score(rating, item))
        hits.append(correct)
    assert rating == pytest.approx(skill, abs=120)
    assert sum(hits[300:]) / 700 == pytest.approx(0.70, abs=0.05)
