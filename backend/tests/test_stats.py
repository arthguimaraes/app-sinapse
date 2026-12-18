from datetime import date, timedelta

import pytest

from app.stats import streak, xp

MONDAY = date(2026, 12, 14)


def days(*ago):
    return {MONDAY - timedelta(days=n) for n in ago}


@pytest.mark.parametrize(
    ("practiced", "expected"),
    [
        (days(), 0),
        (days(0), 1),
        (days(1, 2), 2),  # hoje ainda pode faltar
        (days(2, 3), 2),  # ontem foi o descanso
        (days(3, 4), 0),
        (days(0, 1, 3, 4), 4),  # um descanso na semana passada
        (days(0, 1, 3, 5), 3),  # dois descansos na mesma semana: para no segundo
        (days(0, 1, 2, 4, 5, 6, 7, 8, 10, 11), 10),  # um em cada semana
    ],
)
def test_streak_allows_one_rest_day_a_week(practiced, expected):
    assert streak(practiced, MONDAY) == expected


def test_xp_rewards_reviews_and_not_easy_items():
    assert xp(1, changed=True, seen=False, expected=0.7) == 10
    assert xp(1, changed=True, seen=True, expected=0.7) == 20
    assert xp(1, changed=True, seen=False, expected=0.95) == 2
    assert xp(1, changed=False, seen=True, expected=0.7) == 0
    assert xp(0.4, changed=True, seen=False, expected=0.7) == 0
