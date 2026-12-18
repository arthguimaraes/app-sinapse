"""Quiz de química e Elementle, montados a partir da tabela periódica e de regras de fórmula."""

import json
import math
import random
import re
from fractions import Fraction
from pathlib import Path

from app.answers import InvalidAnswer, grade_tries, normalize
from app.models import Item

ELEMENTS = json.loads(
    (Path(__file__).resolve().parent / "data" / "elements.json").read_text(encoding="utf-8")
)
BY_SYMBOL = {e["symbol"]: e for e in ELEMENTS}
BY_NAME = {normalize(n): e for e in ELEMENTS for n in (e["symbol"], *e["names"])}
NAMES = sorted((e["names"][0].capitalize() for e in ELEMENTS), key=normalize)
MAX_GUESSES = 6
NOBLE_GASES = [0, 2, 10, 18, 36, 54, 86, 118]
AVOGADRO = 6.022  # × 10²³
SUBSCRIPT = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")
SUPERSCRIPT = str.maketrans("0123456789+-", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻")
FROM_SUPERSCRIPT = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")

# Cátions e ânions: as fórmulas dos sais saem do equilíbrio das cargas.
CATIONS = [
    ("Li", 1), ("Na", 1), ("K", 1), ("Ag", 1), ("Mg", 2), ("Ca", 2), ("Ba", 2), ("Zn", 2),
    ("Cu", 1), ("Cu", 2), ("Fe", 2), ("Fe", 3), ("Al", 3),
]  # fmt: skip
ANIONS = [
    ("F", 1), ("Cl", 1), ("Br", 1), ("O", 2), ("S", 2), ("OH", 1), ("NO3", 1), ("SO4", 2),
    ("CO3", 2), ("PO4", 3),
]  # fmt: skip
# Não existem ou se decompõem em condições comuns.
UNSTABLE = {
    "AgOH", "CuOH", "CuF", "CuNO3", "Cu2SO4", "Cu2CO3", "Cu3PO4", "Al2(CO3)3", "Fe2(CO3)3",
    "CuCO3", "Fe2S3",
}  # fmt: skip
# A reação direta do metal com o gás dá principalmente outro produto, ou quase não ocorre.
OTHER_PRODUCT = {
    ("K", 1, "O"), ("Ba", 2, "O"), ("Ag", 1, "O"), ("Cu", 1, "Cl"), ("Fe", 2, "Cl"),
}  # fmt: skip
MOLECULES = [
    "H2O", "CO2", "O2", "N2", "NH3", "CH4", "HCl", "H2SO4", "HNO3", "SO2", "C2H6O", "C3H8",
    "C6H12O6", "H2O2", "CO", "C6H6",
]  # fmt: skip


def composition(formula: str) -> dict[str, int]:
    """Conta os átomos: Ca3(PO4)2 -> Ca 3, P 2, O 8."""
    atoms: dict[str, int] = {}
    multiplier = 1
    for group, group_count, symbol, count in re.findall(
        r"\(([^)]+)\)(\d*)|([A-Z][a-z]?)(\d*)", formula
    ):
        inner = composition(group) if group else {symbol: int(count or 1)}
        multiplier = int(group_count or 1) if group else 1
        for atom, n in inner.items():
            atoms[atom] = atoms.get(atom, 0) + n * multiplier
    return atoms


def molar_mass(formula: str) -> float:
    return sum(BY_SYMBOL[s]["mass"] * n for s, n in composition(formula).items())


def ionic_formula(cation: str, charge: int, anion: str, anion_charge: int) -> str:
    common = math.lcm(charge, anion_charge)
    metals, others = common // charge, common // anion_charge
    polyatomic = len(re.findall("[A-Z]", anion)) > 1
    group = f"({anion})" if polyatomic and others > 1 else anion
    return f"{cation}{metals if metals > 1 else ''}{group}{others if others > 1 else ''}"


# --- Correção ---------------------------------------------------------------

NUMBER = re.compile(r"([-+]?\d+(?:\.\d+)?)\s*(?:g/mol|g|mol|mols)?", re.IGNORECASE)


def _numbers(text: str) -> list[float]:
    parts = re.split(r"\s*;\s*|,\s+", text.strip().replace("−", "-"))
    matches = [NUMBER.fullmatch(part.strip().replace(",", ".")) for part in parts]
    if not all(matches):
        raise InvalidAnswer
    return [float(match[1]) for match in matches]


def _shells(text: str) -> dict[str, int]:
    """Subníveis e elétrons, com o gás nobre aberto: aceita [Ne]3s1 e 1s2 2s2 2p6 3s1."""
    shells: dict[str, int] = {}
    text = text.translate(FROM_SUPERSCRIPT).replace("^", "")
    if core := re.match(r"\s*\[([A-Za-z]{2})\]", text):
        noble = BY_SYMBOL.get(core[1].capitalize())
        if noble is None or noble["number"] not in NOBLE_GASES:
            raise InvalidAnswer
        shells = _shells(noble["configuration"])
        text = text[core.end() :]
    # O expoente só tem dois dígitos quando a camada seguinte continua legível: 3d104s2.
    tokens = re.findall(r"([1-7])([spdf])(1[0-4]|[1-9])(?=\s*(?:[1-7][spdf]|$))", text.lower())
    if "".join(map("".join, tokens)) != re.sub(r"\s", "", text.lower()) or not (tokens or shells):
        raise InvalidAnswer
    for level, kind, electrons in tokens:
        if level + kind in shells:
            raise InvalidAnswer
        shells[level + kind] = int(electrons)
    return shells


def grade(answer: dict, given: str) -> bool:
    kind, values = answer["kind"], answer["values"]
    if kind == "text":
        return normalize(given) in map(normalize, values)
    if kind == "shells":
        return _shells(given) == _shells(values[0])
    numbers = _numbers(given)
    if len(numbers) != len(values):
        raise InvalidAnswer
    tolerance = answer.get("tolerance", 0)
    return all(
        math.isclose(n, v, rel_tol=tolerance) for n, v in zip(numbers, values, strict=True)
    )


def _clue(guessed: float | None, secret: float | None) -> dict:
    """Posição do segredo em relação ao palpite. Lantanídeos e actinídeos não têm grupo."""
    if guessed == secret:
        direction = "equal"
    elif guessed is None or secret is None:
        direction = "unknown"
    else:
        direction = "up" if secret > guessed else "down"
    return {"value": "—" if guessed is None else _trim(round(guessed, 2)), "direction": direction}


def check_guess(answer: dict, guess: str) -> dict:
    element = BY_NAME.get(normalize(guess))
    if element is None:
        raise InvalidAnswer("Não conheço esse elemento. Escolha um nome da lista.")
    secret = BY_SYMBOL[answer["key"].split(":")[1]]
    properties = (
        lambda e: e["number"],
        lambda e: e["mass"],
        lambda e: group(e["number"]),
        lambda e: period(e["number"]),
    )
    return {
        "name": element["names"][0].capitalize(),
        "correct": element is secret,
        "clues": [_clue(prop(element), prop(secret)) for prop in properties],
    }


def grade_guesses(answer: dict, given: str | list[str]) -> float:
    if not isinstance(given, list):
        raise InvalidAnswer
    return grade_tries([check_guess(answer, guess)["correct"] for guess in given], MAX_GUESSES)


# --- Geração ----------------------------------------------------------------


def _pretty(formula: str) -> str:
    return formula.translate(SUBSCRIPT)


def _decimal(value: float, places=2) -> str:
    return f"{value:.{places}f}".replace(".", ",")


def _trim(value: float) -> str:
    return f"{value:.6g}".replace(".", ",")


def _raise(configuration: str) -> str:
    return re.sub(
        r"([spdf])(\d+)", lambda m: m[1] + m[2].translate(SUPERSCRIPT), configuration
    ).replace("]", "] ").strip()


def _item(kind, key, rating, prompt, values, display, explanation, form=None, **extra) -> Item:
    payload = {"prompt": prompt}
    if options := extra.pop("options", None):
        payload["options"] = options
    else:
        payload["format"] = form
    return Item(
        game_type="quiz_quimica",
        subject="quimica",
        payload=payload,
        answer={"key": key, "kind": kind, "values": values, "display": display, **extra},
        explanation=explanation,
        rating=rating,
        source="PubChem e Wikidata",
        license="Domínio público e CC0-1.0",
        lang="pt-BR",
    )


def period(number: int) -> int:
    return next(i for i, noble in enumerate(NOBLE_GASES) if number <= noble)


def group(number: int) -> int | None:
    """None para lantanídeos e actinídeos."""
    row = period(number)
    offset = number - NOBLE_GASES[row - 1]
    size = NOBLE_GASES[row] - NOBLE_GASES[row - 1]
    if offset <= 2 and number != 2:
        return offset
    if size == 32 and offset < 18:
        return None
    return offset + 18 - size


def build_items() -> list[Item]:
    ranked = sorted(ELEMENTS, key=lambda e: -e["links"])
    items = []
    for position, element in enumerate(ranked):
        items += _element_items(element, position / (len(ranked) - 1))
    return items + _formula_items() + _balance_items()


def _element_items(element: dict, rarity: float) -> list[Item]:
    symbol, number = element["symbol"], element["number"]
    name = element["names"][0].capitalize()
    rng = random.Random(symbol)
    place = group(number)
    card = f"{name} ({symbol}): elemento {number}, período {period(number)}"
    card += f", grupo {place}" if place else ""
    card += f", massa atômica {_decimal(element['mass'])}."

    # Alternativas com a mesma inicial, quando houver, para exigir discriminação.
    others = [e for e in ELEMENTS if e is not element]
    rng.shuffle(others)
    others.sort(key=lambda e: (e["symbol"][0] != symbol[0], abs(e["links"] - element["links"])))
    names = [name, *(e["names"][0].capitalize() for e in others[:3])]
    rng.shuffle(names)

    ask_name = f"Que elemento tem o símbolo {symbol}?"
    items = [
        _item("text", f"name:{symbol}", 850 + 600 * rarity, ask_name, [name], name, card,
              options=names),
        _item("text", f"name_typed:{symbol}", 1050 + 700 * rarity, ask_name, element["names"],
              name, card, "Digite o nome."),
        _item("text", f"symbol:{symbol}", 950 + 700 * rarity, f"{name}: qual é o símbolo?",
              [symbol], symbol, card, "Digite o símbolo."),
    ]  # fmt: skip

    elementle = _item("text", f"elementle:{symbol}", 900 + 800 * rarity, "Que elemento é este?",
                      element["names"], name, card)  # fmt: skip
    elementle.game_type = "elementle"
    items.append(elementle)

    configuration = element["configuration"]
    if configuration is None:
        return items
    shown = _raise(configuration)
    outer = re.findall(r"(\d)([spdf])(\d+)", configuration.split("]")[-1])
    highest = max(int(level) for level, _, _ in outer)
    if highest == period(number):  # o paládio foge à regra da camada mais externa
        items.append(
            _item("number", f"period:{symbol}", 1200 + 500 * rarity,
                  f"{name}: em que período da tabela está?", [period(number)],
                  str(period(number)),
                  f"A distribuição é {shown}. A camada mais externa é a {highest}, "
                  f"e o período é o número dessa camada. {card}",
                  "Digite um número de 1 a 7."))  # fmt: skip
    if place and number != 2:
        p = sum(int(n) for _, kind, n in outer if kind == "p")
        sd = sum(int(n) for _, kind, n in outer if kind in "sd")
        why = (
            f"Há {p} elétrons no subnível p; nesse bloco, o grupo é 12 + {p} = {place}."
            if p
            else f"Os elétrons s e d depois do gás nobre somam {sd}, que é o número do grupo."
        )
        items.append(
            _item("number", f"group:{symbol}", 1200 + 500 * rarity,
                  f"{name}: em que grupo da tabela está?", [place], str(place),
                  f"A distribuição é {shown}. {why}", "Digite um número de 1 a 18.")
        )  # fmt: skip
    if number <= 56:
        items.append(
            _item("shells", f"shells:{symbol}", 1650 + 400 * rarity,
                  f"{name} (número atômico {number}): qual é a distribuição eletrônica?",
                  [configuration], shown,
                  f"Parta do gás nobre anterior e distribua os elétrons que faltam: {shown}.",
                  "Digite como [Ne]3s1 ou 1s2 2s2 2p6 3s1.")
        )  # fmt: skip
    return items


def _ion_configuration(symbol: str, charge: int) -> str:
    """O cátion perde primeiro os elétrons da camada mais externa, não os últimos a entrar."""
    configuration = BY_SYMBOL[symbol]["configuration"]
    core, outer = configuration.split("]")
    shells = [[int(a), b, int(c)] for a, b, c in re.findall(r"(\d)([spdf])(\d+)", outer)]
    for _ in range(charge):
        last = max((s for s in shells if s[2]), key=lambda s: (s[0], "spdf".index(s[1])))
        last[2] -= 1
    return f"{core}]" + " ".join(f"{a}{b}{c}" for a, b, c in shells if c)


def _formula_items() -> list[Item]:
    items = []
    salts = {}
    for cation, charge in CATIONS:
        for anion, anion_charge in ANIONS:
            formula = ionic_formula(cation, charge, anion, anion_charge)
            if formula not in UNSTABLE:
                salts[formula] = (cation, charge, anion, anion_charge)

    for formula in [*MOLECULES, *salts]:
        atoms = composition(formula)
        mass = molar_mass(formula)
        shown = _pretty(formula)
        steps = "; ".join(
            f"{s}: {n} × {_decimal(BY_SYMBOL[s]['mass'])}" for s, n in atoms.items()
        )
        size = 25 * (sum(atoms.values()) - 2) ** 0.5
        items.append(
            _item("number", f"mass:{formula}", 1400 + 2 * size,
                  f"Qual é a massa molar de {shown}, em g/mol?", [mass], f"{_decimal(mass)} g/mol",
                  f"Some as massas dos átomos. {steps}. Total: {_decimal(mass)} g/mol.",
                  "Digite um número. Arredondar as massas vale.", tolerance=0.01)
        )  # fmt: skip
        moles = random.Random(formula).choice([0.25, 0.5, 1.5, 2, 2.5, 3, 4, 5])
        grams = round(moles * mass, 1)
        items.append(
            _item("number", f"moles:{formula}", 1500 + 2 * size,
                  f"Quantos mols há em {_decimal(grams, 1)} g de {shown}?", [moles],
                  f"{_trim(moles)} mol",
                  f"Divida a massa pela massa molar: {_decimal(grams, 1)} ÷ {_decimal(mass)} = "
                  f"{_trim(moles)} mol.", "Digite um número.", tolerance=0.02)
        )  # fmt: skip
        if formula in MOLECULES:
            count = moles * AVOGADRO
            items.append(
                _item("number", f"avogadro:{formula}", 1600 + size,
                      f"Em {_trim(moles)} mol de {shown} há N × 10²³ moléculas. Quanto vale N?",
                      [count], _decimal(count),
                      f"Cada mol tem 6,022 × 10²³ moléculas: {_trim(moles)} × 6,022 = "
                      f"{_decimal(count)}.", "Digite um número.", tolerance=0.01)
            )  # fmt: skip

    for formula, (cation, charge, anion, anion_charge) in salts.items():
        shown = _pretty(formula)
        common = math.lcm(charge, anion_charge)
        metals, others = common // charge, common // anion_charge
        ion = _pretty(anion) + (str(anion_charge) if anion_charge > 1 else "").translate(
            SUPERSCRIPT
        ) + "⁻"
        items.append(
            _item("number", f"oxidation:{formula}", 1700 + 60 * (metals + others - 2),
                  f"{shown}: qual é o número de oxidação do {cation}?", [charge], f"+{charge}",
                  f"O composto é neutro. Carga negativa: {others} × {ion} = −{common}. "
                  f"A positiva, +{common}, vem de {metals} {cation}: +{charge} cada.", "Digite um número, como +1.")
        )  # fmt: skip

    for cation, charge in CATIONS:
        configuration = _ion_configuration(cation, charge)
        ion = cation + (str(charge) if charge > 1 else "").translate(SUPERSCRIPT) + "⁺"
        shown = _raise(configuration)
        items.append(
            _item("shells", f"ion:{cation}{charge}", 1900 if charge > 1 else 1800,
                  f"{ion}: qual é a distribuição eletrônica?", [configuration], shown,
                  f"O átomo neutro é {_raise(BY_SYMBOL[cation]['configuration'])}. Os elétrons "
                  f"saem primeiro da camada mais externa: {shown}.",
                  "Digite como [Ne]3s1 ou 1s2 2s2 2p6 3s1.")
        )  # fmt: skip
    return items


def _balance_items() -> list[Item]:
    reactions = []
    for metal, charge in CATIONS:
        for gas, gas_charge in (("O", 2), ("Cl", 1)):
            if (metal, charge, gas) in OTHER_PRODUCT:
                continue
            product = ionic_formula(metal, charge, gas, gas_charge)
            atoms = composition(product)
            reactions.append(
                ([metal, f"{gas}2"], [product], [atoms[metal], Fraction(atoms[gas], 2), 1])
            )
    for c, h, o in [(1, 4, 0), (2, 6, 0), (3, 8, 0), (4, 10, 0), (2, 4, 0), (2, 2, 0), (6, 6, 0),
                    (2, 6, 1), (6, 12, 6)]:  # fmt: skip
        fuel = "".join(
            f"{s}{n if n > 1 else ''}" for s, n in (("C", c), ("H", h), ("O", o)) if n
        )
        oxygen = Fraction(2 * c + Fraction(h, 2) - o, 2)
        reactions.append(([fuel, "O2"], ["CO2", "H2O"], [1, oxygen, c, Fraction(h, 2)]))
    for acid, protons, anion in (("HCl", 1, "Cl"), ("HNO3", 1, "NO3"), ("H2SO4", 2, "SO4")):
        for metal, charge in (("Na", 1), ("K", 1), ("Mg", 2), ("Ca", 2), ("Al", 3)):
            common = math.lcm(protons, charge)
            salt = ionic_formula(metal, charge, anion, protons)
            salts = Fraction(common // charge, composition(salt)[metal])
            reactions.append((
                [acid, ionic_formula(metal, charge, "OH", 1)], [salt, "H2O"],
                [common // protons, common // charge, salts, common],
            ))  # fmt: skip
    for left, right, coefficients in (
        (["H2", "O2"], ["H2O"], [2, 1, 2]),
        (["N2", "H2"], ["NH3"], [1, 3, 2]),
        (["H2O2"], ["H2O", "O2"], [2, 2, 1]),
        (["CaCO3"], ["CaO", "CO2"], [1, 1, 1]),
    ):
        reactions.append((left, right, coefficients))

    items = []
    for left, right, raw in reactions:
        fractions = [Fraction(c) for c in raw]
        scale = math.lcm(*(f.denominator for f in fractions))
        whole = [int(f * scale) for f in fractions]
        divisor = math.gcd(*whole)
        coefficients = [c // divisor for c in whole]
        equation = f"{' + '.join(map(_pretty, left))} → {' + '.join(map(_pretty, right))}"
        terms = [
            f"{c if c > 1 else ''}{_pretty(f)}"
            for c, f in zip(coefficients, left + right, strict=True)
        ]
        balanced = f"{' + '.join(terms[: len(left)])} → {' + '.join(terms[len(left) :])}"
        totals: dict[str, int] = {}
        for c, formula in zip(coefficients, left, strict=False):
            for atom, n in composition(formula).items():
                totals[atom] = totals.get(atom, 0) + c * n
        count = ", ".join(f"{atom} {n}" for atom, n in totals.items())
        items.append(
            _item("number", f"balance:{'+'.join(left)}={'+'.join(right)}",
                  1550 + 30 * min(max(coefficients), 13) + 40 * len(coefficients),
                  f"Balanceie: {equation}", coefficients, "; ".join(map(str, coefficients)),
                  f"{balanced}. Cada lado fica com os mesmos átomos: {count}.",
                  "Digite os menores coeficientes inteiros, na ordem e com o 1, como 2; 1; 2.")
        )  # fmt: skip
    return items
