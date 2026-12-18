"""Ciências gerais: Astrodle, Classifique o ser vivo e quiz com dados e contas."""

import json
import math
import random
from functools import partial

from app.answers import InvalidAnswer, grade_tries, normalize
from app.geography import DATA_DIR
from app.models import Item
from app.quiz import build, decimal

BODIES = json.loads((DATA_DIR / "bodies.json").read_text(encoding="utf-8"))
SPECIES = json.loads((DATA_DIR / "species.json").read_text(encoding="utf-8"))
BODY_BY_NAME = {normalize(b["name"]): b for b in BODIES}
BODY_NAMES = sorted((b["name"] for b in BODIES), key=normalize)
PLANETS = [b for b in BODIES if b["kind"] == "planeta"]
MAX_GUESSES = 6
RANKS = ("Reino", "Filo", "Classe", "Ordem", "Família")
NASA = {"source": "NASA/JPL", "license": "Domínio público"}
CALC = {"source": "gerador"}
VARIANTS = 12  # versões de cada conta

quiz = partial(build, "quiz_ciencias", "ciencias")


def mass(value: float) -> str:
    power = math.floor(math.log10(value))
    superscript = str(power).translate(str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹"))
    return f"{decimal(value / 10**power, 3)} × 10{superscript} kg"


SHOWN = {
    "radius": lambda v: f"{decimal(v)} km",
    "mass": mass,
    "gravity": lambda v: f"{decimal(v)} m/s²",
    "distance": lambda v: f"{decimal(v)} UA",
}


# --- Astrodle ---------------------------------------------------------------


def check_guess(answer: dict, guess: str) -> dict:
    body = BODY_BY_NAME.get(normalize(guess))
    if body is None:
        raise InvalidAnswer("Não conheço esse astro. Escolha um nome da lista.")
    secret = BODY_BY_NAME[normalize(answer["display"])]
    clues = []
    for field, show in SHOWN.items():
        a, b = body[field], secret[field]
        same = math.isclose(a, b, rel_tol=0.01)
        clues.append(
            {"value": show(a), "direction": "equal" if same else "up" if b > a else "down"}
        )
    return {"name": body["name"], "correct": body is secret, "clues": clues}


def grade_guesses(answer: dict, given: str | list[str]) -> float:
    if not isinstance(given, list):
        raise InvalidAnswer
    return grade_tries([check_guess(answer, guess)["correct"] for guess in given], MAX_GUESSES)


def _about(body: dict) -> str:
    kind = f"lua de {body['parent']}" if body["parent"] else body["kind"]
    facts = ", ".join(
        f"{label} {SHOWN[field](body[field])}"
        for field, label in (
            ("radius", "raio"),
            ("mass", "massa"),
            ("gravity", "gravidade"),
            ("distance", "distância ao Sol"),
        )
    )
    # Densidade separa rochosos (3 a 6 g/cm³) de gasosos e gelados (0,6 a 2).
    made = "rochoso" if body["density"] > 3 else "de gás ou gelo"
    return f"{body['name']}: {kind}, {facts}. Densidade {decimal(body['density'])} g/cm³: {made}."


def _astrodle() -> list[Item]:
    rating = {"planeta": 950, "planeta-anão": 1250, "lua": 1400}
    return [
        build(
            "astrodle", "ciencias", f"astro:{body['name']}", rating[body["kind"]],
            "Que astro do Sistema Solar é este?", body["name"], _about(body), **NASA,
        )
        for body in BODIES
    ]  # fmt: skip


# --- Classifique o ser vivo -------------------------------------------------


def grade_ranks(answer: dict, given: str | list[str]) -> float:
    """Cada nível vale o dobro do anterior: acertar só o reino não basta."""
    values = answer["values"]
    if not isinstance(given, list) or len(given) != len(values):
        raise InvalidAnswer
    hits = sum(2**i for i, (a, b) in enumerate(zip(given, values, strict=True)) if a == b)
    return hits / (2 ** len(values) - 1)


def _classify() -> list[Item]:
    items = []
    for position, species in enumerate(SPECIES):
        for level, start, stop in (("facil", 0, 3), ("dificil", 2, 5)):
            rng = random.Random(f"{level}:{species['latin']}")
            steps = []
            for i in range(start, stop):
                right = species["ranks"][i]
                # Opções irmãs (mesmo nível acima) primeiro, para exigir discriminação.
                near = {
                    s["ranks"][i] for s in SPECIES if i == 0 or s["ranks"][i - 1] == species["ranks"][i - 1]
                } - {right}
                far = {s["ranks"][i] for s in SPECIES} - near - {right}
                wrong = rng.sample(sorted(near), min(3, len(near)))
                wrong += rng.sample(sorted(far), min(3 - len(wrong), len(far)))
                steps.append({"rank": RANKS[i], "options": rng.sample([right, *wrong], len(wrong) + 1)})
            values = species["ranks"][start:stop]
            hierarchy = " → ".join(species["ranks"])
            items.append(
                build(
                    "classifique", "ciencias", f"{level}:{species['latin']}",
                    (950 if level == "facil" else 1350) + 400 * position / len(SPECIES),
                    f"Classifique: {species['name']}", " → ".join(values),
                    f"{species['name']} ({species['latin']}): {hierarchy}.",
                    values=values, payload={"steps": steps},
                    source="GBIF e Wikidata", license="CC-BY-4.0 e CC0-1.0",
                )
            )  # fmt: skip
    return items


# --- Quiz -------------------------------------------------------------------


def _astronomy() -> list[Item]:
    items = []
    names = [p["name"] for p in PLANETS]
    for order, planet in enumerate(PLANETS):
        rng = random.Random(planet["name"])
        wrong = rng.sample([n for n in names if n != planet["name"]], 3)
        items.append(
            quiz(f"order:{planet['name']}", 900, f"Qual é o {order + 1}º planeta a partir do Sol?",
                 planet["name"], f"A ordem é: {', '.join(names)}.", options=wrong, **NASA)
        )  # fmt: skip
        days = planet["year"] * 365.25
        shown = f"{decimal(days)} dias" if planet["year"] < 2 else f"{decimal(planet['year'])} anos"
        others = [p for p in PLANETS if p is not planet]
        wrong = [
            f"{decimal(p['year'] * 365.25)} dias" if p["year"] < 2 else f"{decimal(p['year'])} anos"
            for p in rng.sample(others, 3)
        ]
        items.append(
            quiz(f"year:{planet['name']}", 1150,
                 f"Quanto tempo {planet['name']} leva para dar uma volta no Sol?", shown,
                 f"{planet['name']} está a {decimal(planet['distance'])} UA do Sol e leva {shown}. "
                 "Quanto mais longe do Sol, maior o ano.", options=wrong, **NASA)
        )  # fmt: skip
    for body in BODIES:
        if body["parent"]:
            others = sorted({b["parent"] for b in BODIES if b["parent"]} - {body["parent"]})
            rng = random.Random(body["name"])
            items.append(
                quiz(f"moon:{body['name']}", 900 if body["name"] == "Lua" else 1250,
                     f"{body['name']} é lua de que astro?", body["parent"], _about(body),
                     options=rng.sample(others, 3), **NASA)
            )  # fmt: skip
    return items


def _biology() -> list[Item]:
    classes: dict[str, list[dict]] = {}
    for species in SPECIES:
        classes.setdefault(species["ranks"][2], []).append(species)
    items = []
    latin = [s["latin"] for s in SPECIES]
    for position, species in enumerate(SPECIES):
        rng = random.Random(species["latin"])
        name, taxon = species["name"], species["ranks"][2]
        base = 900 + 400 * position / len(SPECIES)
        others = [s for s in SPECIES[: position + 40] if s["ranks"][2] != taxon]
        credit = {"source": "GBIF e Wikidata", "license": "CC-BY-4.0 e CC0-1.0"}
        why = f"{name} ({species['latin']}): {' → '.join(species['ranks'])}."
        if len(classes[taxon]) >= 3:
            items.append(
                quiz(f"class:{species['latin']}", base, f"Qual destes pertence à classe {taxon}?",
                     name, why, options=[s["name"] for s in rng.sample(others, 3)], **credit)
            )  # fmt: skip
        items.append(
            quiz(f"latin:{species['latin']}", base + 350, f"Qual é o nome científico de: {name}?",
                 species["latin"], why,
                 options=rng.sample([n for n in latin if n != species["latin"]], 3), **credit)
        )  # fmt: skip
    return items


PAIRS = {"A": "T", "T": "A", "C": "G", "G": "C"}


def _calculations() -> list[Item]:
    """Contas de física, Terra e genética. A semente fixa mantém sempre as mesmas versões."""
    items = []
    rng = random.Random("ciencias")

    def number(kind, n, rating, prompt, value, unit, why):
        items.append(
            quiz(f"{kind}:{n}", rating, prompt, f"{decimal(value, 4)} {unit}".strip(), why,
                 values=[str(value)], tolerance=0.01, form=f"Digite o valor em {unit}." if unit
                 else "Digite um número.", **CALC)
        )  # fmt: skip

    for n in range(VARIANTS):
        hours, speed = rng.randint(2, 9), 5 * rng.randint(8, 22)
        number("speed", n, 1000, f"Um carro anda {hours * speed} km em {hours} h. Qual é a "
               "velocidade média?", speed, "km/h",
               f"Velocidade média é distância ÷ tempo: {hours * speed} ÷ {hours} = {speed} km/h.")  # fmt: skip
        m, v = 10 * rng.randint(3, 60), rng.choice([10, 20, 25, 40, 50])
        number("density", n, 1150, f"Um objeto tem {m} g e ocupa {v} cm³. Qual é a densidade?",
               m / v, "g/cm³", f"Densidade é massa ÷ volume: {m} ÷ {v} = {decimal(m / v, 4)} g/cm³. "
               f"Na água (1 g/cm³), ele {'afunda' if m > v else 'flutua ou fica em equilíbrio'}.")  # fmt: skip
        kg, a = rng.randint(2, 40), rng.randint(2, 12)
        number("force", n, 1200, f"Que força acelera {kg} kg a {a} m/s²?", kg * a, "N",
               f"Segunda lei de Newton, F = m · a: {kg} × {a} = {kg * a} N.")  # fmt: skip
        ohm, amp = rng.randint(3, 60), rng.randint(2, 10)
        number("ohm", n, 1300, f"Uma corrente de {amp} A passa por um resistor de {ohm} Ω. Qual é a "
               "tensão?", ohm * amp, "V", f"Lei de Ohm, U = R · i: {ohm} × {amp} = {ohm * amp} V.")  # fmt: skip
        kg, h = rng.randint(2, 30), rng.randint(2, 25)
        number("energy", n, 1400, f"Qual é a energia potencial de {kg} kg a {h} m de altura? Use "
               "g = 10 m/s².", kg * 10 * h, "J", f"E = m · g · h: {kg} × 10 × {h} = {kg * 10 * h} J.")  # fmt: skip
        halves, life, start = rng.randint(2, 5), rng.randint(2, 30), rng.choice([80, 160, 320, 640])
        left = start / 2**halves
        number("half_life", n, 1500, f"A meia-vida de uma substância é de {life} dias. De {start} g, "
               f"quantos restam após {life * halves} dias?", left, "g",
               f"São {life * halves} ÷ {life} = {halves} meias-vidas. A massa cai pela metade a cada "
               f"uma: {start} ÷ 2^{halves} = {decimal(left)} g.")  # fmt: skip
        planet = PLANETS[n % len(PLANETS)]
        kg = 10 * rng.randint(4, 10)
        if n < len(PLANETS):
            weight = round(kg * planet["gravity"])
            number("weight", n, 1250, f"A gravidade em {planet['name']} é {decimal(planet['gravity'])} "
                   f"m/s². Quanto pesa lá uma pessoa de {kg} kg?", weight, "N",
                   f"Peso é massa × gravidade: {kg} × {decimal(planet['gravity'])} ≈ {weight} N. "
                   "A massa não muda de um planeta para outro; o peso, sim.")  # fmt: skip

        strand = "".join(rng.choices("ATCG", k=5 + n // 4))
        pair = "".join(PAIRS[c] for c in strand)
        items.append(
            quiz(f"dna:{n}", 1050, f"Qual é a fita complementar de DNA de {strand}?", pair,
                 f"A liga com T, e C liga com G: {strand} → {pair}.",
                 form="Digite só as letras, na mesma ordem.", **CALC)
        )  # fmt: skip
        rna = pair.replace("T", "U")
        items.append(
            quiz(f"rna:{n}", 1300, f"Que RNA mensageiro é transcrito da fita molde {strand}?", rna,
                 f"No RNA, a uracila (U) entra no lugar da timina (T): {strand} → {rna}.",
                 form="Digite só as letras, na mesma ordem.", **CALC)
        )  # fmt: skip

    crosses = [("AA", "aa"), ("Aa", "Aa"), ("Aa", "aa"), ("AA", "Aa"), ("aa", "aa"), ("AA", "AA")]
    for n, (one, other) in enumerate(crosses):
        children = ["".join(sorted(a + b)) for a in one for b in other]
        percent = 25 * children.count("aa")
        number("cross", n, 1350, f"No cruzamento {one} × {other}, qual é a chance de um filho ter a "
               "característica recessiva (aa)?", percent, "%",
               f"Quadro de Punnett: {', '.join(children)}. São {percent // 25} em 4 com aa.")  # fmt: skip
    return items


def build_items() -> list[Item]:
    return _astrodle() + _classify() + _astronomy() + _biology() + _calculations()
