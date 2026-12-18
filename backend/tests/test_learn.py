import pytest

from app import chemistry, compare, geography, learn, math_quiz, nerdle, words

SAVED = [i for m in (geography, chemistry, words, nerdle) for i in m.build_items()]


def test_every_concept_has_a_source():
    assert all(f"concept:{title}" in learn.SOURCES for title in learn.CONCEPTS)
    generators = {f.__name__ for level in math_quiz.LEVELS for f in level}
    assert generators == set(learn.MATH)


def test_every_item_has_a_card_except_words_without_definition():
    for item in SAVED:
        cards = learn.cards(item)
        assert cards or item.subject in ("portugues", "ingles"), item.answer["key"]
        assert all(card["summary"] or card["meanings"] for card in cards)


@pytest.mark.parametrize(
    ("key", "titles"),
    [
        ("flag:BRA", ["Brasil"]),
        ("mass:H2O", ["Massa molar"]),
        ("mass:CO", ["Massa molar"]),  # monóxido de carbono, não cobalto
        ("period:Fe", ["Período da tabela periódica", "Ferro"]),
        ("elementle:Hg", ["Mercúrio"]),
    ],
)
def test_cards_of_an_item(key, titles):
    item = next(i for i in SAVED if i.answer["key"] == key)
    assert [card["title"] for card in learn.cards(item)] == titles


def test_comparison_shows_both():
    item = compare.generate("maior_menor_paises", "geografia", 1000)
    assert [card["title"] for card in learn.cards(item)] == item.payload["options"]


def test_cut_keeps_whole_sentences():
    text = "Tem 3.5 km. " + "Uma frase comum aqui. " * 40
    assert learn.cut(text, 60) == "Tem 3.5 km. Uma frase comum aqui. Uma frase comum aqui."


def test_math_practice_keeps_the_topic():
    item = math_quiz.generate(0, "logarithm")
    assert item.answer["topic"] == "logarithm"
    assert item.rating == math_quiz.level_rating(7)
