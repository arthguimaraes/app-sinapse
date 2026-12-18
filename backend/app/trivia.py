"""Curiosidades do dia, calculadas a partir das mesmas bases dos jogos (sem texto escrito à mão)."""

import random
import re
from datetime import date, timedelta
from itertools import combinations

from app import chemistry, geography, history, science

EARTH = next(b for b in science.BODIES if b["name"] == "Terra")
FIRST_DAY = date(2026, 1, 1)


def _number(value: float) -> str:
    """1234567 -> 1.234.567; 2.5 -> 2,5."""
    text = f"{value:,.0f}" if value >= 100 else f"{value:,.1f}".rstrip("0").rstrip(".")
    return text.replace(",", "X").replace(".", ",").replace("X", ".")


def _year(year: int) -> str:
    return f"{-year} a.C." if year < 0 else str(year)


def _family(species: dict) -> str:
    return re.sub(r"\s*\(.*\)", "", species["ranks"][-1])


def _countries() -> list[tuple[str, str, str]]:
    facts = []
    countries = list(geography.COUNTRIES.values())
    name = lambda c: c["names"][0]
    brazil = geography.COUNTRIES["BRA"]
    crowded = sorted((c for c in countries if c["area"] and c["population"]), key=lambda c: c["population"] / c["area"])
    many = [c for c in countries if len([code for code in c["borders"] if code in geography.COUNTRIES]) >= 7]
    for c in countries:
        if c["area"] and c["population"] and c is not brazil:
            rank = len(crowded) - crowded.index(c)
            facts.append((
                f"{name(c)} tem cerca de {_number(c['population'] / c['area'])} habitantes por km².",
                f"São {_number(c['population'])} pessoas em {_number(c['area'])} km². O Brasil tem "
                f"{_number(brazil['population'] / brazil['area'])} por km². Entre {len(crowded)} países, "
                f"{name(c)} é o {rank}º mais povoado por área. Capital: {', '.join(c['capitals']) or 'nenhuma'}.",
            ))
        if c in many:
            neighbors = sorted(geography._name(code) for code in c["borders"] if code in geography.COUNTRIES)
            facts.append((
                f"{name(c)} faz fronteira com {len(neighbors)} países.",
                f"Os vizinhos são {', '.join(neighbors[:-1])} e {neighbors[-1]}. Só {len(many)} países do mundo "
                f"têm sete vizinhos ou mais.",
            ))
    by_area = sorted((c for c in countries if c["area"]), key=lambda c: c["area"])
    for small, big in zip(by_area, by_area[len(by_area) // 2 :]):
        ratio = big["area"] / small["area"]
        if ratio >= 3:
            facts.append((
                f"Caberiam cerca de {_number(round(ratio))} {name(small)} dentro de {name(big)}.",
                f"{name(big)} tem {_number(big['area'])} km², e {name(small)}, {_number(small['area'])} km². "
                f"Para comparar, o Brasil tem {_number(brazil['area'])} km².",
            ))
    return [("geografia", *fact) for fact in facts]


def _bodies() -> list[tuple[str, str, str]]:
    facts = []
    for b in science.BODIES:
        n = b["name"]
        if b["kind"] == "planeta" and n != "Terra":
            if b.get("day") and b.get("year") and abs(b["day"]) > b["year"] * 365.25:
                facts.append((
                    f"Em {n}, um dia dura mais que um ano inteiro.",
                    f"Um dia é uma volta do planeta em torno de si mesmo; um ano, uma volta em torno do Sol. {n} gira "
                    f"tão devagar que a volta em si mesmo leva {_number(abs(b['day']))} dias terrestres, e a volta no "
                    f"Sol, {_number(b['year'] * 365.25)}.",
                ))
            elif b.get("year") and b.get("distance"):
                facts.append((
                    f"Um ano em {n} dura {_number(b['year'])} anos terrestres.",
                    f"{n} está {_number(b['distance'])} vezes mais longe do Sol que a Terra. Quanto mais longe, maior a "
                    f"volta e mais devagar o planeta anda nela, então o ano fica mais longo.",
                ))
        if b.get("gravity") and n != "Terra":
            facts.append((
                f"Quem pesa 70 kg na Terra sentiria o peso de {_number(70 * b['gravity'] / EARTH['gravity'])} kg em {n}.",
                f"A gravidade em {n} é de {_number(b['gravity'])} m/s², contra {_number(EARTH['gravity'])} m/s² na "
                f"Terra. A massa do corpo não muda; o que muda é a força com que {n} o puxa.",
            ))
        if b.get("density") and b["density"] < 1:
            facts.append((
                f"{n} boiaria numa banheira gigante.",
                f"A densidade de {n} é {_number(b['density'])} g/cm³, menor que a da água (1 g/cm³), e tudo que é "
                f"menos denso que a água flutua nela. A Terra tem {_number(EARTH['density'])} g/cm³.",
            ))
        if b.get("radius") and b["radius"] > EARTH["radius"] * 2:
            facts.append((
                f"Caberiam cerca de {_number((b['radius'] / EARTH['radius']) ** 3)} Terras dentro de {n}.",
                f"O raio de {n} é de {_number(b['radius'])} km, e o da Terra, {_number(EARTH['radius'])} km: "
                f"{_number(b['radius'] / EARTH['radius'])} vezes maior. O volume cresce com o cubo do raio, por isso "
                f"a conta dá tantas Terras.",
            ))
    return [("ciencias", *fact) for fact in facts]


def _species() -> list[tuple[str, str, str]]:
    facts = []
    families: dict[str, list[dict]] = {}
    for s in science.SPECIES:
        families.setdefault(_family(s), []).append(s)
    for family, members in families.items():
        for a, b in list(combinations(members, 2))[:3]:
            facts.append((
                f"{a['name']} e {b['name'].lower()} são parentes: da mesma família, {family}.",
                f"Os nomes científicos são {a['latin']} e {b['latin']}. A classificação dos dois: "
                f"{' › '.join(a['ranks'])}. A família reúne {len(members)} dos seres vivos dos jogos.",
            ))
    return [("ciencias", *fact) for fact in facts]


def _elements() -> list[tuple[str, str, str]]:
    facts = []
    for e in chemistry.ELEMENTS:
        n = e["names"][0].capitalize()
        about = f"{n} é o elemento de número atômico {e['number']} e símbolo {e['symbol']}."
        if e.get("melting"):
            celsius = e["melting"] - 273.15
            melts = f"O ponto de fusão é {_number(e['melting'])} K, ou {_number(celsius)} °C; a água derrete a 0 °C."
            if 25 < celsius < 37:
                facts.append((f"{n} derreteria na palma da sua mão.", f"{about} {melts} A pele fica perto de 35 °C."))
            elif celsius < 25:
                facts.append((f"{n} só fica sólido abaixo de {_number(celsius)} °C.", f"{about} {melts} Por isso, em temperatura ambiente, não é sólido."))
            elif celsius > 2000:
                facts.append((f"{n} só derrete acima de {_number(celsius)} °C.", f"{about} {melts} Um forno de cozinha chega a uns 250 °C."))
        if e.get("mass") and e["number"] > 1:
            facts.append((
                f"Um átomo de {n.lower()} pesa cerca de {_number(e['mass'] / 1.008)} vezes um de hidrogênio.",
                f"{about} A massa atômica é {_number(e['mass'])} u; a do hidrogênio, o mais leve de todos, é 1,008 u.",
            ))
    return [("quimica", *fact) for fact in facts]


def _events() -> list[tuple[str, str, str]]:
    facts = []
    by_year: dict[int, list[dict]] = {}
    events = sorted(history.EVENTS, key=lambda e: e["year"])
    for e in events:
        by_year.setdefault(e["year"], []).append(e)
    for e in events:
        if not e.get("about"):
            continue
        ago = FIRST_DAY.year - e["year"] - (1 if e["year"] < 0 else 0)
        near = sorted((o for o in events if o is not e and abs(o["year"] - e["year"]) <= 15), key=lambda o: -o.get("links", 0))[:3]
        detail = f"{e['about'][0].upper() + e['about'][1:]}. Aconteceu no {history.century(e['year'])}."
        if e.get("end") and e["end"] != e["year"]:
            detail += f" Durou de {_year(e['year'])} a {_year(e['end'])}."
        if near:
            detail += " Na mesma época: " + "; ".join(f"{o['name']} ({_year(o['year'])})" for o in near) + "."
        facts.append((f"Há cerca de {_number(ago)} anos, em {_year(e['year'])}: {e['name']}.", detail))
    for year, same in by_year.items():
        for a, b in list(combinations(same, 2))[:2]:
            if a.get("about") and b.get("about"):
                facts.append((
                    f"{a['name']} e {b['name']} aconteceram no mesmo ano, {_year(year)}.",
                    f"{a['name']}: {a['about'][0].lower() + a['about'][1:]}. {b['name']}: {b['about'][0].lower() + b['about'][1:]}.",
                ))
    return [("historia", *fact) for fact in facts]


def _all() -> list[tuple[str, str, str]]:
    facts = _countries() + _bodies() + _species() + _elements() + _events()
    # Ordem fixa, mas misturada: dias seguidos não repetem a mesma matéria por acaso.
    random.Random(7).shuffle(facts)
    return facts


FACTS = _all()


def for_day(day: date) -> dict:
    subject, text, detail = FACTS[(day - FIRST_DAY).days % len(FACTS)]
    return {"day": day.isoformat(), "subject": subject, "text": text, "detail": detail}


def recent(today: date, days: int = 7) -> list[dict]:
    """A de hoje primeiro, depois as dos dias anteriores."""
    return [for_day(today - timedelta(days=back)) for back in range(days)]
