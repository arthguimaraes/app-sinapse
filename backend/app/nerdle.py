"""Nerdle: adivinhar uma conta de 8 símbolos em 6 tentativas."""

import random
import re
from fractions import Fraction

from app.answers import InvalidAnswer, grade_tries
from app.models import Item
from app.words import color

LENGTH = 8
TRIES = 6
ITEMS = 1000
NUMBER = r"(?:0|[1-9]\d*)"
EQUATION = re.compile(rf"({NUMBER}(?:[-+*/]{NUMBER})+)=({NUMBER})")


def value(expression: str) -> Fraction:
    total = Fraction(0)
    for sign, term in re.findall(r"([+-]?)([\d*/]+)", expression):
        result = Fraction(1)
        for operator, number in re.findall(r"([*/]?)(\d+)", term):
            result = result / int(number) if operator == "/" else result * int(number)
        total += -result if sign == "-" else result
    return total


def pretty(equation: str) -> str:
    text = equation.replace("*", "×").replace("/", "÷").replace("-", "−")
    return re.sub(r"([+−×÷=])", r" \1 ", text)


def check_guess(answer: dict, guess: str) -> dict:
    match = EQUATION.fullmatch(guess)
    if len(guess) != LENGTH or match is None:
        raise InvalidAnswer("Monte uma conta de 8 símbolos, com um número depois do =.")
    try:
        holds = value(match[1]) == int(match[2])
    except ZeroDivisionError:
        raise InvalidAnswer("Não dá para dividir por zero.") from None
    if not holds:
        raise InvalidAnswer("A conta não fecha: os dois lados precisam ser iguais.")
    return {"word": guess, "boards": [color(answer["values"][0], guess)]}


def grade_guesses(answer: dict, given: str | list[str]) -> float:
    if not isinstance(given, list):
        raise InvalidAnswer
    words = [check_guess(answer, guess)["word"] for guess in given]
    return grade_tries([word == answer["values"][0] for word in words], TRIES)


def _random_equation(rng: random.Random) -> str | None:
    # Metade dos números com um dígito, para caberem contas de duas operações.
    number = lambda: str(rng.randint(1, rng.choice([9, 99])))  # noqa: E731
    expression = number()
    for _ in range(rng.choice([1, 1, 2])):
        expression += rng.choice("+-*/") + number()
    result = value(expression)
    equation = f"{expression}={result}"
    return equation if result > 0 and EQUATION.fullmatch(equation) else None


def build_items() -> list[Item]:
    rng = random.Random("nerdle")  # semente fixa: sempre as mesmas contas
    equations: dict[str, None] = {}
    while len(equations) < ITEMS:
        equation = _random_equation(rng)
        if equation and len(equation) == LENGTH:
            equations[equation] = None
    return [_item(equation) for equation in equations]


def _item(equation: str) -> Item:
    hard = len(re.findall(r"[*/]", equation))
    operators = len(re.findall(r"[-+*/]", equation))
    explanation = f"{pretty(equation)}."
    if hard and operators > hard:
        explanation += " Multiplicação e divisão vêm antes de soma e subtração."
    return Item(
        game_type="nerdle",
        subject="matematica",
        payload={"words": 1, "tries": TRIES, "length": LENGTH, "keyboard": "math"},
        answer={"key": f"nerdle:{equation}", "values": [equation], "display": pretty(equation)},
        explanation=explanation,
        # Menos símbolos repetidos dão menos pistas por palpite.
        rating=900 + 150 * hard + 100 * (operators - 1) + 50 * max(len(set(equation)) - 5, 0),
        source="gerador",
        lang="pt-BR",
    )
