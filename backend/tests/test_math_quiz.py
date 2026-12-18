import pytest

from app import math_quiz
from app.answers import InvalidAnswer
from app.math_quiz import evaluate, grade


def answer(kind, *values):
    return {"kind": kind, "values": list(values)}


@pytest.mark.parametrize("level", range(1, 11))
def test_generated_answers_are_accepted(level):
    for _ in range(300):
        item = math_quiz.generate(math_quiz.level_rating(level))
        assert item.rating == 800 + 150 * level
        display = item.answer["display"]
        assert grade(item.answer, display), (item.payload, display)
        prompt = item.payload["prompt"]
        if item.answer["kind"] == "ordered":
            with pytest.raises(InvalidAnswer):
                grade(item.answer, prompt)


@pytest.mark.parametrize(
    ("key", "given", "correct"),
    [
        (answer("ordered", "1/2"), "2/4", True),
        (answer("ordered", "1/2"), "0,5", True),
        (answer("ordered", "1/2"), "1/3", False),
        (answer("ordered", "-3"), "x = −3", True),
        (answer("ordered", "sqrt(3)/2"), "√3/2", True),
        (answer("ordered", "sqrt(3)/2"), "sqrt(3)/2", True),
        (answer("ordered", "3", "1"), "x = 3 e y = 1", True),
        (answer("ordered", "3", "1"), "1; 3", False),
        (answer("set", "2", "5"), "5; 2", True),
        (answer("set", "2", "5"), "5, 2", True),
        (answer("expr", "3*x**2*sin(x)+x**3*cos(x)"), "x²(3 sen x + x cos x)", True),
        (answer("expr", "3*x**2*sin(x)+x**3*cos(x)"), "3x^2 sen(x)", False),
        (answer("integral", "x*e**x-e**x"), "e^x(x-1) + C", True),
        (answer("integral", "x*e**x-e**x"), "x e^x", False),
    ],
)
def test_equivalent_forms(key, given, correct):
    assert grade(key, given) is correct


@pytest.mark.parametrize(
    "given", ["", "abc", "40+45", "170/2", "1 000", "1/0", "8; 5", "85 * 1", "(" * 100]
)
def test_unreadable_or_unfinished_answer(given):
    with pytest.raises(InvalidAnswer):
        grade(answer("ordered", "85"), given)


@pytest.mark.parametrize(
    "given", ["__import__('os')", "9**9**9**9", "x.real", "lambda: 1", "ln(0-1)", "(0-1)^0.5"]
)
def test_hostile_expression_is_rejected(given):
    with pytest.raises(InvalidAnswer):
        evaluate(given, 1.0)
