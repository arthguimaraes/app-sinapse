import pytest

from app import words
from app.answers import InvalidAnswer, normalize
from app.words import check_guess, color, grade_guesses

C, P, A = "correct", "present", "absent"
ONE = {"values": ["terço"]}
TWO = {"values": ["parte", "minha"]}


@pytest.mark.parametrize(
    ("answer", "guess", "expected"),
    [
        ("terco", "terco", [C] * 5),
        ("terco", "corte", [P, P, C, P, P]),
        ("cacau", "banco", [A, C, A, P, A]),
        ("areal", "arara", [C, C, P, A, A]),  # a segunda sobra de A e a de R não recebem cor
        ("ossos", "sopas", [P, P, A, A, C]),
    ],
)
def test_colors_with_repeated_letters(answer, guess, expected):
    assert color(answer, guess) == expected


def test_guess_gets_its_accents():
    assert check_guess(ONE, "TERCO") == {"word": "terço", "boards": [[C] * 5]}
    assert [len(b) for b in check_guess(TWO, "jogos")["boards"]] == [5, 5]
    with pytest.raises(InvalidAnswer):
        check_guess(ONE, "asssa")


def test_scores():
    wrong = ["jogos", "redes", "muito", "sobre", "livro", "tempo", "mundo"]
    assert grade_guesses(ONE, ["terco"]) == 1
    assert grade_guesses(ONE, [*wrong[:5], "terço"]) == 0.5
    assert grade_guesses(ONE, wrong[:6]) == 0
    assert grade_guesses(TWO, ["parte", "minha"]) == 1
    assert grade_guesses(TWO, [*wrong[:5], "minha", "parte"]) == 0.5
    assert grade_guesses(TWO, [*wrong[:6], "parte"]) == pytest.approx(0.2)


@pytest.mark.parametrize(
    "given",
    ["terço", ["jogos"], ["terço", "jogos"], ["jogos"] * 7, ["asssa"]],
)
def test_unfinished_or_invalid_match(given):
    with pytest.raises(InvalidAnswer):
        grade_guesses(ONE, given)


def test_items_are_winnable():
    items = words.build_items()
    assert len({i.answer["key"] for i in items}) == len(items)
    for item in items:
        assert grade_guesses(item.answer, item.answer["values"]) == 1
        assert len({normalize(w) for w in item.answer["values"]}) == item.payload["words"]
