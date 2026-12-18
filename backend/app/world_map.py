"""Clique no mapa, em que a nota sai da distância entre o clique e o país, e Globo, de palpites."""

import json

from app.answers import InvalidAnswer
from app.geography import COUNTRIES, DATA_DIR, _explanation, _item, distance_and_bearing
from app.models import Item

PATHS: dict[str, str] = json.loads((DATA_DIR / "map.json").read_text(encoding="utf-8"))
WORLD = [-170, -84, 350, 141]  # x, y, largura e altura, em graus; y é a latitude trocada de sinal
VIEWS = {
    "Africa": [-27, -39, 90, 76],
    "Americas": [-135, -62, 105, 120],
    "Asia": [25, -57, 125, 70],
    "Europe": [-26, -72, 88, 39],
    "Oceania": [108, -10, 74, 60],
}
NEAR_SHORE_KM = 100  # clique no mar, ao lado da ilha certa, vale
# Menor que isto, o país tem poucos pixels na tela.
MIN_AREA = {"region": 2_500, "world": 50_000}


def _rings(path: str) -> list[list[tuple[float, float]]]:
    rings = []
    for part in path.split("M")[1:]:
        numbers = [float(n) for n in part.rstrip("Z").split(",")]
        rings.append(list(zip(numbers[::2], numbers[1::2], strict=True)))
    return rings


RINGS = {code: _rings(path) for code, path in PATHS.items()}


def inside(code: str, x: float, y: float) -> bool:
    crossings = False
    for ring in RINGS[code]:
        for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1], strict=True):
            if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
                crossings = not crossings
    return crossings


def grade(answer: dict, given: str) -> float:
    """1 no país; fora dele, menos que a nota de acerto, caindo até 0 a 3.000 km."""
    try:
        x, y = map(float, given.split(","))
    except ValueError:
        raise InvalidAnswer from None
    if not (-180 <= x <= 180 and -90 <= y <= 90):
        raise InvalidAnswer
    if inside(answer["code"], x, y):
        return 1.0
    # shortcut: distância até o vértice mais próximo, não até a fronteira. Só afeta a nota parcial.
    distance = min(
        distance_and_bearing([-y, x], [-py, px])[0]
        for ring in RINGS[answer["code"]]
        for px, py in ring
    )
    if distance <= NEAR_SHORE_KM and not any(inside(code, x, y) for code in RINGS):
        return 1.0
    return round(max(0.0, 0.45 * (1 - distance / 3000)), 2)


def build_items() -> list[Item]:
    by_fame = sorted(COUNTRIES.values(), key=lambda c: -c["links"])
    items = []
    for position, country in enumerate(by_fame):
        code, name, (lat, lng) = country["code"], country["names"][0], country["latlng"]
        if code in PATHS:
            answer = {"key": f"globo:{code}", "values": country["names"], "display": name}
            # Sem imagem, o primeiro palpite é às cegas: um pouco mais difícil que o Flagle.
            rating = 1000 + 800 * position / (len(by_fame) - 1)
            items.append(_item("globo", country, {"prompt": "Que país é este?"}, answer, rating))
        left, top, width, height = VIEWS[country["region"]]
        in_view = left < lng < left + width and top < -lat < top + height
        kinds = [("region", VIEWS[country["region"]], True, 0)] if in_view else []
        kinds += [("world", WORLD, True, 200), ("blank", WORLD, False, 400)]
        for kind, view, borders, bonus in kinds:
            if code not in PATHS or country["area"] < MIN_AREA.get(kind, MIN_AREA["world"]):
                continue
            items.append(
                Item(
                    game_type="clique_no_mapa",
                    subject="geografia",
                    payload={
                        "prompt": f"Clique no mapa: {name}",
                        "map": {"view": view, "borders": borders},
                    },
                    answer={
                        "key": f"map_{kind}:{code}", "values": country["names"],
                        "display": name, "code": code,
                    },  # fmt: skip
                    explanation=_explanation(country),
                    rating=850 + 600 * position / len(by_fame) + bonus,
                    source="world-countries e Natural Earth",
                    license="ODbL-1.0 e domínio público",
                    lang="pt-BR",
                )
            )
    return items


def shapes() -> list[dict]:
    return [
        {
            "name": COUNTRIES[code]["names"][0] if code in COUNTRIES else None,
            "path": path,
            "center": COUNTRIES[code]["latlng"][::-1] if code in COUNTRIES else None,
        }
        for code, path in PATHS.items()
    ]
