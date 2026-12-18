import json

import pytest

from app import learn
from scripts import write_learn

GOOD = "O Brasil tem 26 estados e fica na América do Sul. " + "É um país grande e diverso. " * 3


@pytest.fixture(autouse=True)
def sources(monkeypatch, tmp_path):
    text = "O Brasil tem 8,5 milhões de km² e 26 estados."
    monkeypatch.setattr(learn, "SOURCES", {
        "country:BRA": {"title": "Brasil", "text": text},
        "concept:Função (matemática)": {"title": "Função (matemática)", "text": text},
        "word:banco": {"title": "banco", "meanings": ["assento"]},
    })  # fmt: skip
    monkeypatch.setattr(learn, "CARDS", {})
    monkeypatch.setattr(learn, "CARDS_FILE", tmp_path / "cards.json")
    monkeypatch.setattr(write_learn, "FOLDER", tmp_path)


@pytest.mark.parametrize(
    ("topic", "summary", "accepted"),
    [
        ("country:BRA", GOOD, True),
        ("country:BRA", GOOD.replace("26", "27"), False),
        ("country:BRA", "Curto.", False),
        ("country:BRA", "**Brasil** " + GOOD, False),
        ("country:XXX", GOOD, False),
    ],
)
def test_cards_are_checked_against_the_source(topic, summary, accepted):
    assert (write_learn.problem(topic, summary) is None) == accepted


def test_round_trip_and_export_only_what_is_missing(tmp_path):
    write_learn.export_files()
    part = (tmp_path / "parte-01.txt").read_text(encoding="utf-8")
    assert "São 2 cartões" in part and "banco" not in part

    # O chat às vezes põe bloco de código ou negrito em volta do código.
    reply = f"Aqui estão:\n```\n[country:BRA]\n{GOOD}\n\n**[concept:Função (matemática)]**\nCurto.\n```"
    (tmp_path / "resposta-01.txt").write_text(reply, encoding="utf-8-sig")
    assert list(write_learn.parse(reply)) == ["country:BRA", "concept:Função (matemática)"]
    write_learn.import_files()
    assert json.loads(learn.CARDS_FILE.read_text(encoding="utf-8")).keys() == {"country:BRA"}

    write_learn.export_files()
    part = (tmp_path / "parte-01.txt").read_text(encoding="utf-8")
    assert "[concept:Função (matemática)]" in part and "[country:BRA]" not in part
