"""Contra o relógio: contas de cabeça, mais difíceis a cada acerto."""

import random

from app.math_quiz import level_rating
from app.models import Item

TOP_LEVEL = 7
START_RATING = 950
STEP = 75  # cada acerto sobe meio nível


def _operation(level: int) -> tuple[str, int]:
    def pick(low, high):
        return random.randint(low, high)

    def add(a, b):
        return (f"{a} + {b}", a + b)

    def subtract(a, b):
        return (f"{a + b} − {b}", a)

    def times(a, b):
        return (f"{a} × {b}", a * b)

    def divide(a, b):
        return (f"{a * b} ÷ {b}", a)

    tens, base = 10 * pick(1, 9), pick(2, 20)
    return random.choice(
        {
            1: [add(pick(2, 9), pick(2, 9)), subtract(pick(2, 9), pick(2, 9))],
            2: [add(pick(11, 50), pick(2, 9)), times(pick(2, 5), pick(2, 9))],
            3: [add(pick(11, 60), pick(11, 39)), times(pick(3, 9), pick(3, 9))],
            4: [subtract(pick(11, 60), pick(11, 39)), divide(pick(3, 9), pick(3, 9))],
            5: [add(pick(101, 500), pick(101, 400)), times(pick(11, 30), pick(3, 9))],
            6: [(f"{tens}% de {10 * base}", tens * base // 10), divide(pick(11, 30), pick(3, 9))],
            7: [times(pick(11, 25), pick(11, 19)), subtract(pick(101, 500), pick(101, 400))],
        }[level]
    )


def generate(rating: float) -> Item:
    level = min(max(round((rating - 800) / 150), 1), TOP_LEVEL)
    prompt, value = _operation(level)
    return Item(
        game_type="relogio",
        subject="matematica",
        payload={"prompt": prompt, "format": "Digite um número."},
        answer={"kind": "ordered", "values": [str(value)], "display": str(value)},
        rating=level_rating(level),
        source="gerador",
        lang="pt-BR",
    )
