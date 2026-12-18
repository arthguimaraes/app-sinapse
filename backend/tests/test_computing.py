import pytest

from app import computing, connections, english, science
from app.answers import InvalidAnswer


@pytest.mark.parametrize("level", range(1, 9))
def test_bits_accept_their_own_answer(level):
    for _ in range(60):
        item = computing.generate_bits(computing.level_rating(level))
        assert computing.grade_bits(item.answer, item.answer["display"])


def test_bits_notation():
    answer = {"base": 2, "number": 5}
    assert all(computing.grade_bits(answer, text) for text in ("101", "0b101", "0000 0101"))
    assert not computing.grade_bits(answer, "100")
    for text in ("102", "", "-101", "1_01"):
        with pytest.raises(InvalidAnswer):
            computing.grade_bits(answer, text)


def test_circuit_grade():
    item = next(i for i in computing.build_items() if i.answer["key"] == "circuit:Meio somador")
    solution = ["G1=XOR A B", "G2=AND A B", "S=G1", "V=G2"]
    assert computing.grade_circuit(item.answer, solution) == 1
    assert computing.grade_circuit(item.answer, ["S=A", "V=B"]) < 0.5
    for wrong in (["S=A"], ["G1=AND A G2", "S=G1", "V=A"], ["G1=AND A", "S=G1", "V=A"], []):
        with pytest.raises(InvalidAnswer):
            computing.grade_circuit(item.answer, wrong)


def test_snippets_print_something_short():
    for level in range(1, 7):
        for _ in range(30):
            item = computing.generate_snippet(computing.level_rating(level))
            assert 0 < len(item.answer["display"]) <= 100


def test_connections_have_one_solution():
    items = connections.build_items()
    assert len(items) > 100
    assert {i.subject for i in items} == {"geografia", "quimica", "historia", "ciencias", "ingles"}
    for item in items:
        groups = [set(g["cards"]) for g in item.answer["groups"]]
        assert set().union(*groups) == set(range(16))
        assert len(item.payload["connect"]) == 16


def test_connections_grade():
    cards = [list(range(i, i + 4)) for i in (0, 4, 8, 12)]
    answer = {"groups": [{"rule": str(c), "cards": c} for c in cards]}
    right = [",".join(map(str, c)) for c in cards]
    assert connections.grade_guesses(answer, right) == 1
    assert connections.grade_guesses(answer, ["0,1,2,4", *right]) == pytest.approx(0.95)
    assert connections.check_guess(answer, "0,1,2,4")["near"]
    for unfinished in (right[:3], [*right, "0,1,2,4"], ["0,1,2"]):
        with pytest.raises(InvalidAnswer):
            connections.grade_guesses(answer, unfinished)


def test_english_contractions():
    answer = {"values": ["She does not work.", "She has written it."]}
    for text in ("she doesn't work", "She doesn’t work.", "she's written it"):
        assert english.grade(answer, text)
    assert not english.grade(answer, "she don't work")


def test_verb_forms():
    assert [english.third(v) for v in ("study", "play", "watch", "do")] == [
        "studies", "plays", "watches", "does"
    ]  # fmt: skip
    assert [english.ing(v) for v in ("write", "swim", "read")] == ["writing", "swimming", "reading"]


def test_classification_needs_the_last_rank():
    answer = {"values": ["Animais", "Cordados", "Mamíferos"]}
    assert science.grade_ranks(answer, ["Animais", "Cordados", "Aves"]) < 0.5
    assert science.grade_ranks(answer, ["Animais", "Cordados", "Mamíferos"]) == 1
