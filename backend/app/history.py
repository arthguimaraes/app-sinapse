"""Jogos de história, montados a partir dos eventos do Wikidata em app/data/events.json."""

import json
import random
from bisect import bisect_left
from itertools import combinations
from pathlib import Path

from app.answers import InvalidAnswer
from app.models import Item

EVENTS = json.loads(
    (Path(__file__).resolve().parent / "data" / "events.json").read_text(encoding="utf-8")
)  # em ordem de data
TIMELINES = 600
FIRST_DECADE = 1500
ROMAN = ("", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX")


def century(year: int) -> str:
    """O século I vai do ano 1 ao 100; não existe ano 0."""
    number = (abs(year) + 99) // 100
    return f"século {'X' * (number // 10)}{ROMAN[number % 10]}{' a.C.' if year < 0 else ''}"


def decade(year: int) -> str:
    return f"década de {year // 10 * 10}"


def shown(year: int) -> str:
    return f"{-year} a.C." if year < 0 else str(year)


def span(event: dict) -> str:
    start, end = event["year"], event["end"]
    return shown(start) if start == end else f"{shown(start)} a {shown(end)}"


def _scale(label, step: int, first: int) -> list[str]:
    years = range(first, EVENTS[-1]["year"] + step, step)
    return list(dict.fromkeys(label(y) for y in years if y))


CENTURIES = _scale(century, 50, EVENTS[0]["year"])
DECADES = _scale(decade, 10, FIRST_DECADE)


def _explanation(event: dict) -> str:
    text = f"{event['name']}: {span(event)} ({century(event['year'])})."
    if event["about"]:
        text += f" {event['about'][0].upper()}{event['about'][1:].rstrip('.')}."
    position = EVENTS.index(event)
    near = EVENTS[max(position - 1, 0) : position] + EVENTS[position + 1 : position + 2]
    around = "; ".join(f"{e['name']} ({span(e)})" for e in near)
    return f"{text} Perto dali no tempo: {around}."


def _item(game: str, key: str, rating: float, payload: dict, values: list[str], display, why):
    return Item(
        game_type=game,
        subject="historia",
        payload=payload,
        answer={"key": key, "values": values, "display": display},
        explanation=why,
        rating=rating,
        source="Wikidata",
        license="CC0-1.0",
        lang="pt-BR",
    )


# --- Correção ---------------------------------------------------------------


def grade_scale(answer: dict, given: str | list[str]) -> float:
    """Um século de distância vale 0,4. Nas décadas, a nota cai 0,3 por década."""
    value = answer["values"][0]
    scale, drop = (DECADES, 0.3) if value in DECADES else (CENTURIES, 0.6)
    if given not in scale:
        raise InvalidAnswer
    return max(0.0, round(1 - drop * abs(scale.index(given) - scale.index(value)), 2))


def grade_order(answer: dict, given: str | list[str]) -> float:
    """1 com tudo em ordem; 0 quando os pares certos não passam da metade, que é o acaso."""
    order = answer["values"]
    if not isinstance(given, list) or sorted(given) != sorted(order):
        raise InvalidAnswer
    pairs = [given.index(a) < given.index(b) for a, b in combinations(order, 2)]
    return max(0.0, 2 * sum(pairs) / len(pairs) - 1)


# --- Geração ----------------------------------------------------------------


def build_items() -> list[Item]:
    by_fame = sorted(EVENTS, key=lambda e: -e["links"])
    items = []
    for position, event in enumerate(by_fame):
        items += _event_items(event, 900 + 700 * position / (len(by_fame) - 1))
    return items + _timelines(by_fame) + _pairs(by_fame)


def _event_items(event: dict, base: float) -> list[Item]:
    name, year, why = event["name"], event["year"], _explanation(event)
    rng = random.Random(event["id"])  # semente fixa: as alternativas são sempre as mesmas
    began = "começou" if event["end"] != year else "aconteceu"
    items = []

    def add(game, kind, bonus, payload, value):
        key = f"{kind}:{event['id']}"
        items.append(_item(game, key, base + bonus, payload, [value], value, why))

    add("que_seculo", "century", 0,
        {"prompt": f"Em que século {began}: {name}?", "scale": CENTURIES}, century(year))  # fmt: skip
    if year >= FIRST_DECADE:
        add("que_seculo", "decade", 350,
            {"prompt": f"Em que década {began}: {name}?", "scale": DECADES}, decade(year))  # fmt: skip

    # Anos errados mais distantes em épocas antigas, de que se lembra com menos precisão.
    gap = 10 if year >= 1800 else 25 if year >= 1400 else 60
    steps = rng.sample([s for s in range(-3, 4) if s], 3)
    years = sorted(y for y in (year, *(year + s * gap + rng.randint(-3, 3) for s in steps)) if y)
    if len(years) == 4 and years[-1] <= 2020:
        add("quiz_historia", "year", 150,
            {"prompt": f"Em que ano {began}: {name}?", "options": [shown(y) for y in years]},
            shown(year))  # fmt: skip

    others = [e for e in EVENTS if e["kind"] == event["kind"] and abs(e["year"] - year) > 25]
    if len(others) < 3:
        others = [e for e in EVENTS if abs(e["year"] - year) > 25]
    others.sort(key=lambda e: abs(e["year"] - year))  # da mesma época, para exigir discriminação
    names = [name, *(e["name"] for e in rng.sample(others[:12], 3))]
    rng.shuffle(names)
    add("quiz_historia", "event", 100,
        {"prompt": f"Qual destes eventos {began} em {shown(year)}?", "options": names},
        name)  # fmt: skip
    return items


def _pairs(by_fame: list[dict]) -> list[Item]:
    """Quem veio antes? Datas mais próximas e eventos menos conhecidos deixam mais difícil."""
    rng = random.Random("quem_veio_antes")
    items = []
    for position, event in enumerate(by_fame):
        fame = 300 * position / (len(by_fame) - 1)
        for gap in (200, 40, 8):
            others = [e for e in EVENTS if e is not event and gap / 2 <= abs(e["year"] - event["year"]) <= gap]
            if not others:
                continue
            other = rng.choice(others)
            first, second = sorted((event, other), key=lambda e: e["year"])
            options = [first["name"], second["name"]]
            rng.shuffle(options)
            why = f"{first['name']}: {span(first)}. {second['name']}: {span(second)}. " + (
                f"Uma diferença de {second['year'] - first['year']} anos."
            )
            items.append(_item(
                "quem_veio_antes", f"before:{first['id']}-{second['id']}",
                850 + fame + {200: 0, 40: 200, 8: 450}[gap],
                {"prompt": "Qual destes começou primeiro?", "options": options},
                [first["name"]], first["name"], why,
            ))  # fmt: skip
    return list({i.answer["key"]: i for i in items}.values())


def _timelines(by_fame: list[dict]) -> list[Item]:
    """Mais cartas, datas mais próximas e eventos menos conhecidos deixam mais difícil."""
    rng = random.Random("linha_do_tempo")
    items: dict[str, Item] = {}
    while len(items) < TIMELINES:
        level = rng.randint(0, 5)
        pool = sorted(by_fame[: 80 + (len(by_fame) - 80) * level // 5], key=lambda e: e["year"])
        size, gap = 4 + level // 2, (150, 80, 50, 30, 15, 8)[level]
        start = rng.randrange(len(pool))
        cards = [pool[start]]
        while len(cards) < size:
            # A próxima carta vem de 1 a 3 intervalos depois.
            wanted = cards[-1]["end"] + rng.uniform(1, 3) * gap
            position = bisect_left(pool, wanted, key=lambda e: e["year"])
            if position == len(pool):
                break
            cards.append(pool[position])
        # Sem sobreposição, para a ordem não depender de usar o início ou o fim.
        if len(cards) < size or any(
            b["year"] - a["end"] < gap for a, b in zip(cards, cards[1:], strict=False)
        ):
            continue
        names = [e["name"] for e in cards]
        mixed = rng.sample(names, size)
        if mixed == names:
            mixed.reverse()
        display = " → ".join(f"{e['name']} ({span(e)})" for e in cards)
        item = _item("linha_do_tempo", f"timeline:{'-'.join(e['id'] for e in cards)}",
                     950 + 130 * level,
                     {"prompt": "Ordene do mais antigo ao mais recente.", "cards": mixed},
                     names, display, None)  # fmt: skip
        items[item.answer["key"]] = item
    return list(items.values())
