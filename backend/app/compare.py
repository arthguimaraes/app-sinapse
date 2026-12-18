"""Maior ou menor: compara dois países ou dois elementos. Quanto mais próximos, mais difícil."""

import random
from collections.abc import Callable
from typing import NamedTuple

from app.chemistry import ELEMENTS
from app.geography import COUNTRIES
from app.models import Item
from app.science import BODIES, SHOWN

# Razão entre os dois valores em cada nível, do mais fácil ao mais difícil.
BANDS = [(10, 1e9), (5, 10), (3, 5), (2, 3), (1.6, 2), (1.35, 1.6), (1.25, 1.35), (1.05, 1.25)]


class Property(NamedTuple):
    question: str
    values: dict[str, float]  # do mais conhecido ao menos conhecido
    show: Callable[[float], str]
    min_ratio: float = 1.05


def people(value: float) -> str:
    if value >= 1e9:
        return f"{value / 1e9:.1f} bilhão de habitantes".replace(".", ",")
    if value >= 1e6:
        return f"{value / 1e6:.1f} milhões de habitantes".replace(".", ",")
    return f"{value / 1e3:.0f} mil habitantes"


def thousands(value: float) -> str:
    return f"{value:,.0f}".replace(",", ".")


def celsius(kelvin: float) -> str:
    return f"{thousands(kelvin - 273.15)} °C".replace("-", "−")


def _places(field: str) -> dict[str, float]:
    ranked = sorted(COUNTRIES.values(), key=lambda c: -c["links"])
    return {c["names"][0]: c[field] for c in ranked if c["area"] >= 1000 and c[field]}


def _elements(field: str, skip=()) -> dict[str, float]:
    ranked = sorted(ELEMENTS, key=lambda e: -e["links"])
    return {
        e["names"][0].capitalize(): e[field]
        for e in ranked
        if e["number"] <= 94 and e["symbol"] not in skip
    }


def _bodies(field: str) -> dict[str, float]:
    return {b["name"]: b[field] for b in BODIES}


PROPERTIES = {
    "maior_menor_paises": [
        # As populações vêm de anos diferentes: diferença pequena não seria confiável.
        Property("Qual país tem mais habitantes", _places("population"), people, 1.25),
        Property("Qual país tem a maior área", _places("area"), lambda v: f"{thousands(v)} km²"),
    ],
    "maior_menor_elementos": [
        Property(
            "Qual elemento tem a maior massa atômica",
            _elements("mass"),
            lambda v: f"{v:.1f}".replace(".", ","),
        ),
        # Hélio, carbono e arsênio não fundem à pressão normal.
        Property(
            "Qual elemento tem o maior ponto de fusão",
            _elements("melting", skip=("He", "C", "As")),
            celsius,
        ),
    ],
    "maior_menor_astros": [
        Property("Qual astro tem o maior raio", _bodies("radius"), SHOWN["radius"]),
        Property("Qual astro tem a maior massa", _bodies("mass"), SHOWN["mass"]),
        Property("Em qual astro a gravidade é maior", _bodies("gravity"), SHOWN["gravity"]),
    ],
}


SOURCES = {
    "geografia": ("world-countries e Wikidata", "ODbL-1.0 e CC0-1.0"),
    "quimica": ("PubChem", "Domínio público"),
    "ciencias": ("NASA/JPL", "Domínio público"),
}


def level_rating(level: int) -> int:
    return 800 + 150 * level


def generate(game: str, subject: str, rating: float) -> Item:
    level = min(max(round((rating - 800) / 150), 1), len(BANDS))
    low, high = BANDS[level - 1]
    prop = random.choice([p for p in PROPERTIES[game] if p.min_ratio <= low])
    # Níveis fáceis usam só os nomes mais conhecidos.
    names = list(prop.values)
    pool = names[: int(len(names) * min(1, 0.3 + 0.1 * level))]
    while True:
        first, second = random.sample(pool, 2)
        small, big = sorted((first, second), key=prop.values.get)
        ratio = prop.values[big] / prop.values[small]
        if low <= ratio < high:
            break
    values = f"{big}: {prop.show(prop.values[big])}. {small}: {prop.show(prop.values[small])}."
    if prop.question.endswith("fusão"):
        why = values  # a razão entre temperaturas em °C não diz nada
    elif ratio >= 2:
        why = f"{values} A razão é de cerca de {ratio:.0f} para 1."
    else:
        why = f"{values} A diferença é de cerca de {100 * (ratio - 1):.0f}%."
    return Item(
        game_type=game,
        subject=subject,
        payload={"prompt": f"{prop.question}: {first} ou {second}?", "options": [first, second]},
        answer={"values": [big], "display": big},
        explanation=why,
        rating=level_rating(level),
        source=SOURCES[subject][0],
        license=SOURCES[subject][1],
        lang="pt-BR",
    )
