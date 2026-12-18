"""Quiz de geografia, Flagle e País pelo contorno, montados a partir da base de países em app/data."""

import json
import math
import random
from pathlib import Path

from app.answers import InvalidAnswer, grade_tries, normalize
from app.models import Item

DATA_DIR = Path(__file__).resolve().parent / "data"
MAX_GUESSES = 6
EARTH_RADIUS_KM = 6371
MAX_DISTANCE_KM = 20_000  # metade da volta ao mundo: 0% de proximidade

REGIONS = {
    "Africa": "África", "Americas": "América", "Asia": "Ásia", "Europe": "Europa",
    "Oceania": "Oceania",
}  # fmt: skip
SUBREGIONS = {
    "Australia and New Zealand": "Austrália e Nova Zelândia", "Caribbean": "Caribe",
    "Central America": "América Central", "Central Asia": "Ásia Central",
    "Central Europe": "Europa Central", "Eastern Africa": "África Oriental",
    "Eastern Asia": "Leste Asiático", "Eastern Europe": "Europa Oriental",
    "Melanesia": "Melanésia", "Micronesia": "Micronésia", "Middle Africa": "África Central",
    "North America": "América do Norte", "Northern Africa": "Norte da África",
    "Northern Europe": "Norte da Europa", "Polynesia": "Polinésia",
    "South America": "América do Sul", "South-Eastern Asia": "Sudeste Asiático",
    "Southeast Europe": "Sudeste da Europa", "Southern Africa": "Sul da África",
    "Southern Asia": "Sul da Ásia", "Southern Europe": "Sul da Europa",
    "Western Africa": "África Ocidental", "Western Asia": "Ásia Ocidental",
    "Western Europe": "Europa Ocidental",
}  # fmt: skip
# Em dois continentes, ou classificados de formas diferentes conforme a fonte.
UNCLEAR_CONTINENT = {"ARM", "AZE", "CYP", "EGY", "GEO", "IDN", "KAZ", "RUS", "TLS", "TUR"}
# Bandeiras praticamente iguais: no Flagle, vale qualquer uma das duas.
TWIN_FLAGS = {"IDN": "MCO", "MCO": "IDN", "ROU": "TCD", "TCD": "ROU"}

COUNTRIES = {
    c["code"]: c for c in json.loads((DATA_DIR / "countries.json").read_text(encoding="utf-8"))
}


NAMES = sorted((c["names"][0] for c in COUNTRIES.values()), key=normalize)
BY_NAME = {normalize(name): c for c in COUNTRIES.values() for name in c["names"]}


def grade_quiz(answer: dict, given: str) -> bool:
    return normalize(given) in map(normalize, answer["values"])


def grade_route(answer: dict, given: str | list[str]) -> float:
    """Caminho válido e mais curto vale 1; válido e mais longo, proporcionalmente menos; com um salto sem fronteira, 0."""
    if not isinstance(given, list):
        raise InvalidAnswer
    path = [COUNTRIES[answer["from"]], *map(_find, given), COUNTRIES[answer["to"]]]
    if any(b["code"] not in a["borders"] for a, b in zip(path, path[1:])):
        return 0.0
    return round((len(answer["values"]) + 1) / (len(path) - 1), 2)


def _routes() -> list[Item]:
    """Pares de países a 2 a 5 fronteiras de distância, pelo caminho mais curto (busca em largura)."""
    rng = random.Random("fronteiras")
    known = sorted((c for c in COUNTRIES.values() if c["borders"]), key=lambda c: -c["links"])
    items = []
    for position, start in enumerate(known[:120]):
        previous = {start["code"]: None}
        layer = [start["code"]]
        for _ in range(5):
            following = []
            for code in layer:
                for neighbor in COUNTRIES[code]["borders"]:
                    if neighbor in COUNTRIES and neighbor not in previous:
                        previous[neighbor] = code
                        following.append(neighbor)
            layer = following
        far = [code for code, back in previous.items() if back and _hops(previous, code) >= 2]
        for end in rng.sample(far, min(2, len(far))):
            path = [end]
            while previous[path[-1]]:
                path.append(previous[path[-1]])
            path.reverse()
            names = [_name(code) for code in path]
            items.append(_item(
                "fronteiras",
                COUNTRIES[end],
                {
                    "prompt": f"Vá de {names[0]} até {names[-1]} passando só por países vizinhos.",
                    "route": {"from": names[0], "to": names[-1], "between": len(path) - 2},
                },
                {"key": f"rota:{start['code']}-{end}", "from": start["code"], "to": end,
                 "values": names[1:-1], "display": " → ".join(names)},
                900 + 150 * (len(path) - 3) + 250 * position / 119,
            ))  # fmt: skip
    return items


def _hops(previous: dict, code: str) -> int:
    hops = 0
    while previous[code]:
        code, hops = previous[code], hops + 1
    return hops


def _find(name: str) -> dict:
    country = BY_NAME.get(normalize(name))
    if country is None:
        raise InvalidAnswer("Não conheço esse país. Escolha um nome da lista.")
    return country


def distance_and_bearing(start: list[float], end: list[float]) -> tuple[float, float]:
    """Distância em km e azimute inicial em graus (0 = norte, 90 = leste)."""
    lat1, lng1, lat2, lng2 = map(math.radians, (*start, *end))
    dlng = lng2 - lng1
    haversine = (
        math.sin((lat2 - lat1) / 2) ** 2
        + math.cos(lat1) * math.cos(lat2) * math.sin(dlng / 2) ** 2
    )
    bearing = math.atan2(
        math.sin(dlng) * math.cos(lat2),
        math.cos(lat1) * math.sin(lat2) - math.sin(lat1) * math.cos(lat2) * math.cos(dlng),
    )
    distance = 2 * EARTH_RADIUS_KM * math.asin(min(1, math.sqrt(haversine)))
    return distance, math.degrees(bearing) % 360


def check_guess(answer: dict, guess: str) -> dict:
    """Pistas de um palpite, medidas entre os centros dos dois países."""
    country = _find(guess)
    name = country["names"][0]
    about = {
        "name": name,
        "code": country["code"],
        "capital": country["capitals"][0].rstrip(".") if country["capitals"] else None,
        "continent": REGIONS[country["region"]],
    }
    if grade_quiz(answer, guess):
        return {**about, "correct": True, "distance_km": 0, "bearing": 0, "proximity": 100}
    target = COUNTRIES[answer["key"].split(":")[1]]
    distance, bearing = distance_and_bearing(country["latlng"], target["latlng"])
    return {
        **about,
        "correct": False,
        "distance_km": round(distance),
        "bearing": round(bearing),
        "proximity": max(0, math.floor(100 * (1 - distance / MAX_DISTANCE_KM))),
    }


def grade_guesses(answer: dict, given: str | list[str]) -> float:
    if not isinstance(given, list):
        raise InvalidAnswer
    return grade_tries([check_guess(answer, guess)["correct"] for guess in given], MAX_GUESSES)


def shape_path(code: str) -> Path:
    return DATA_DIR / "shapes" / f"{code}.svg"


def image_path(answer: dict) -> Path | None:
    for kind, folder in (("flag", "flags"), ("shape", "shapes")):
        if code := answer.get(kind):
            return DATA_DIR / folder / f"{code}.svg"
    return None


def _name(code: str) -> str:
    return COUNTRIES[code]["names"][0]


def _explanation(country: dict) -> str:
    text = f"{country['names'][0]}. "
    if country["capitals"]:
        text += f"Capital: {country['capitals'][0].rstrip('.')}. "
    text += f"Continente: {REGIONS[country['region']]} ({SUBREGIONS[country['subregion']]}). "
    if not country["borders"]:
        return text + "Não tem fronteira terrestre."
    borders = sorted((_name(c) for c in country["borders"] if c in COUNTRIES), key=normalize)
    return text + f"Faz fronteira com: {', '.join(borders)}."


def _near(country: dict, rng: random.Random, allowed) -> list[dict]:
    """Três países parecidos, da mesma sub-região quando der, para exigir discriminação."""
    pool = [c for c in COUNTRIES.values() if c is not country and allowed(c)]
    rng.shuffle(pool)
    pool.sort(
        key=lambda c: (c["subregion"] != country["subregion"], c["region"] != country["region"])
    )
    return pool[:3]


def build_items() -> list[Item]:
    by_fame = sorted(COUNTRIES.values(), key=lambda c: -c["links"])
    by_area = sorted(COUNTRIES.values(), key=lambda c: -c["area"])
    last = len(COUNTRIES) - 1
    items = []
    for position, country in enumerate(by_fame):
        items += _country_items(country, 900 + 800 * position / last)
        if (DATA_DIR / "shapes" / f"{country['code']}.svg").exists():
            # Contorno: país grande e conhecido é fácil; pequeno e pouco conhecido, difícil.
            mean_position = (position + by_area.index(country)) / 2
            items.append(
                _item(
                    "contorno",
                    country,
                    {"prompt": "Que país tem este contorno?"},
                    {
                        "key": f"contorno:{country['code']}",
                        "values": country["names"],
                        "display": country["names"][0],
                        "shape": country["code"],
                    },
                    900 + 800 * mean_position / last,
                )
            )
    return items + _routes()


def _item(game: str, country: dict, payload: dict, answer: dict, rating: float) -> Item:
    return Item(
        game_type=game,
        subject="geografia",
        payload=payload,
        answer=answer,
        explanation=_explanation(country),
        rating=rating,
        source="world-countries, Natural Earth, Wikidata e CLDR",
        license="ODbL-1.0, domínio público, CC0-1.0 e Unicode-3.0",
        lang="pt-BR",
    )


def _country_items(country: dict, base: float) -> list[Item]:
    code, name = country["code"], country["names"][0]
    items = []

    def add(kind, prompt, values, bonus, wrong=None, game="quiz_geografia", flag=None):
        # Semente fixa: as alternativas de um item são sempre as mesmas.
        payload = {"prompt": prompt, "flag": flag is not None}
        if wrong:
            payload["options"] = [values[0], *wrong]
            random.Random(f"{kind}:{code}").shuffle(payload["options"])
        else:
            payload["format"] = "Digite o nome."
        answer = {"key": f"{kind}:{code}", "values": values, "display": values[0], "flag": flag}
        items.append(_item(game, country, payload, answer, base + bonus))

    rng = random.Random(code)
    twin = TWIN_FLAGS.get(code)
    flag_names = country["names"] + (COUNTRIES[twin]["names"] if twin else [])
    add("flagle", "De que país é esta bandeira?", flag_names, 0, game="flagle", flag=code)
    others = [c["names"][0] for c in _near(country, rng, lambda c: c["code"] != twin)]
    add("flag", "De que país é esta bandeira?", country["names"], 0, others, flag=code)

    if code not in UNCLEAR_CONTINENT:
        region = REGIONS[country["region"]]
        others = [r for r in REGIONS.values() if r != region]
        add("continent", f"{name}: em que continente fica?", [region], -100, others)

    neighbours = [b for b in country["borders"] if b in COUNTRIES]
    if neighbours:
        others = _near(country, rng, lambda c: c["code"] not in country["borders"])
        add(
            "border",
            f"{name}: com qual destes países faz fronteira?",
            [_name(rng.choice(neighbours))],
            100,
            [c["names"][0] for c in others],
        )

    if country["capitals"] and not _gives_away(country):
        capital = country["capitals"][0]
        near = _near(country, rng, lambda c: c["capitals"])
        ask_capital = f"{name}: qual é a capital?"
        ask_country = f"{capital} é a capital de que país?"
        add("capital", ask_capital, country["capitals"], 50, [c["capitals"][0] for c in near])
        add("capital_of", ask_country, country["names"], 50, [c["names"][0] for c in near])
        add("capital_typed", ask_capital, country["capitals"], 250)
        add("capital_of_typed", ask_country, country["names"], 250)
    return items


def _gives_away(country: dict) -> bool:
    """Cidade do Panamá, Luxemburgo: a pergunta já traz a resposta."""
    return any(
        normalize(a) in normalize(b) or normalize(b) in normalize(a)
        for a in country["names"]
        for b in country["capitals"]
    )
