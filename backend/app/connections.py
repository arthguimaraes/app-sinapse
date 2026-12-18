"""Conexões: 16 cartas em 4 grupos, montados com as bases dos outros jogos."""

import random

from app import history, science
from app.answers import InvalidAnswer, normalize
from app.chemistry import ELEMENTS, group
from app.english import TENSES, VERBS, past
from app.geography import COUNTRIES, SUBREGIONS
from app.models import Item

PUZZLES = 60  # por matéria
MAX_MISTAKES = 4
FAMILIES = {
    1: "Metais alcalinos", 2: "Metais alcalinoterrosos", 14: "Família do carbono",
    15: "Família do nitrogênio", 16: "Calcogênios", 17: "Halogênios", 18: "Gases nobres",
}  # fmt: skip


def _groups() -> dict[str, dict[str, list[str]]]:
    """Regra de cada grupo e seus membros, por matéria, do mais ao menos conhecido."""
    subjects = ("geografia", "quimica", "historia", "ciencias", "ingles")
    result: dict[str, dict[str, list[str]]] = {subject: {} for subject in subjects}

    def add(subject, rule, member):
        result[subject].setdefault(rule, []).append(member)

    for country in sorted(COUNTRIES.values(), key=lambda c: -c["links"]):
        add("geografia", f"Países: {SUBREGIONS[country['subregion']]}", country["names"][0])
    for element in ELEMENTS:
        column = group(element["number"])
        if column and element["number"] != 1:  # o hidrogênio não é metal alcalino
            add("quimica", FAMILIES.get(column, f"Grupo {column}"), element["names"][0].capitalize())
    for event in sorted(history.EVENTS, key=lambda e: -e["links"]):
        start, end = history.century(event["year"]), history.century(event["end"])
        if start == end and event["links"] >= 55 and len(event["name"]) <= 40:
            add("historia", f"Eventos do {start}", event["name"])
    for species in science.SPECIES:
        add("ciencias", f"Classe: {species['ranks'][2]}", species["name"])
    for body in science.BODIES:
        kind = f"Luas de {body['parent']}" if body["parent"] else f"Astro do tipo {body['kind']}"
        add("ciencias", kind, body["name"])
    for verb in VERBS:
        add("ingles", "Passado regular" if verb[1] is None else "Passado irregular", past(verb))
        add("ingles", "Verbos no infinitivo", verb[0])
        if verb[2] and verb[2] != verb[1]:
            add("ingles", "Particípio irregular", verb[2])
    for _, _, markers, _ in TENSES[:4]:
        for marker in markers:
            add("ingles", "Expressões de tempo", marker)
    return {
        subject: {rule: members for rule, members in groups.items() if len(members) >= 4}
        for subject, groups in result.items()
    }


def check_guess(answer: dict, guess: str) -> dict:
    """`guess` traz as posições das 4 cartas: 0,3,7,12."""
    try:
        picked = {int(part) for part in guess.split(",")}
    except ValueError:
        raise InvalidAnswer from None
    if len(picked) != 4 or not picked <= set(range(16)):
        raise InvalidAnswer("Escolha 4 cartas.")
    best = max(answer["groups"], key=lambda g: len(picked & set(g["cards"])))
    hits = len(picked & set(best["cards"]))
    return {
        "correct": hits == 4,
        "near": hits == 3,
        "rule": best["rule"] if hits == 4 else None,
        "cards": sorted(picked),
    }


def grade_guesses(answer: dict, given: str | list[str]) -> float:
    """Fração de grupos achados, menos 0,05 por erro."""
    if not isinstance(given, list):
        raise InvalidAnswer
    found, mistakes = set(), 0
    for index, guess in enumerate(given):
        clue = check_guess(answer, guess)
        if clue["correct"]:
            found.add(clue["rule"])
        else:
            mistakes += 1
        over = len(found) == 4 or mistakes == MAX_MISTAKES
        if over != (index == len(given) - 1):
            raise InvalidAnswer("A partida ainda não terminou.")
    return max(0.0, round(len(found) / 4 - 0.05 * mistakes, 2))


def build_items() -> list[Item]:
    items = []
    for subject, groups in _groups().items():
        rng = random.Random(subject)
        made: dict[str, Item] = {}
        for n in range(PUZZLES):
            # As últimas usam também os membros menos conhecidos.
            reach = 4 + 8 * n // PUZZLES
            rules = rng.sample(sorted(groups), 4)
            chosen = {rule: rng.sample(groups[rule][:reach], 4) for rule in rules}
            names = [normalize(name) for members in chosen.values() for name in members]
            everywhere = [normalize(m) for rule in rules for m in groups[rule]]
            # Cada carta só pode caber em um dos quatro grupos.
            if any(everywhere.count(name) > 1 for name in names):
                continue
            cards = rng.sample([m for members in chosen.values() for m in members], 16)
            key = f"connect:{'|'.join(sorted(cards))}"
            made[key] = Item(
                game_type="conexoes",
                subject=subject,
                payload={"prompt": "Ache 4 grupos de 4 com algo em comum.", "connect": cards},
                answer={
                    "key": key,
                    "values": rules,
                    "display": "; ".join(rules),
                    "groups": [
                        {"rule": rule, "cards": sorted(cards.index(m) for m in members)}
                        for rule, members in chosen.items()
                    ],
                },
                explanation="\n".join(f"{r}: {', '.join(m)}." for r, m in chosen.items()),
                rating=1050 + 400 * n / PUZZLES,
                source="Bases dos outros jogos",
                license="ODbL-1.0, CC0-1.0 e CC-BY-4.0",
                lang="pt-BR",
            )
        items += made.values()
    return items
