"""Aprender conteúdo: liga cada item aos seus temas e monta os cartões.

Os textos vêm da Wikipédia e do Wikcionário (scripts/build_learn.py) e são encurtados uma única vez
pelo Claude (scripts/write_learn.py). Sem essa versão, o cartão usa o começo do texto da fonte.
"""

import json
import re
from pathlib import Path

from app import chemistry, compare, geography
from app.models import Item

DATA_DIR = Path(__file__).resolve().parent / "data"
SOURCES_FILE = DATA_DIR / "learn_sources.json"
CARDS_FILE = DATA_DIR / "learn_cards.json"
MAX_SUMMARY = 600

# Gerador da pergunta -> artigo da Wikipédia em português.
MATH = {
    "addition": "Adição", "subtraction": "Subtração", "multiplication": "Multiplicação",
    "times_table": "Multiplicação", "division": "Divisão", "fraction_sum": "Fração",
    "percentage": "Porcentagem", "proportion": "Regra de três simples",
    "linear_equation": "Equação linear", "power": "Potenciação", "square_root": "Raiz quadrada",
    "quadratic": "Equação quadrática", "logarithm": "Logaritmo",
    "trigonometry": "Função trigonométrica", "function_value": "Função (matemática)",
    "linear_system": "Sistema de equações lineares", "determinant": "Determinante",
    "derivative_polynomial": "Derivada", "derivative_product": "Regra do produto",
    "integral_polynomial": "Integral", "integral_by_parts": "Integração por partes",
    "geometric_series": "Série geométrica",
}  # fmt: skip
# Tipo da pergunta -> artigo.
CHEMISTRY = {
    "mass": "Massa molar", "moles": "Mol", "avogadro": "Constante de Avogadro",
    "oxidation": "Número de oxidação", "balance": "Equação química",
    "ion": "Configuração eletrônica", "shells": "Configuração eletrônica",
    "period": "Período da tabela periódica", "group": "Grupo da tabela periódica",
}  # fmt: skip
ORDER = "Ordem de operações"
CONCEPTS = sorted({*MATH.values(), *CHEMISTRY.values(), ORDER})
# O que praticar depois de ler o cartão: sem os jogos em que ele entregaria a resposta.
PRACTICE = {
    "country": ("continent", "border", "capital", "capital_of", "capital_typed", "flag"),
    "element": ("name_typed", "symbol", "period", "group", "shells"),
}


def _load(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


SOURCES = _load(SOURCES_FILE)  # tema -> {title, url, text} ou {title, url, meanings}
CARDS = _load(CARDS_FILE)  # tema -> {summary, generated_by}


def topics(item: Item) -> list[str]:
    kind, _, name = item.answer.get("key", "").partition(":")
    if item.game_type == "quiz_matematica":
        concept = MATH.get(item.answer.get("topic"))
        return [f"concept:{concept}"] if concept else []
    if item.game_type == "nerdle":
        return [f"concept:{ORDER}"]
    if item.game_type == "maior_menor_paises":
        return [f"country:{_country(n)['code']}" for n in item.payload["options"]]
    if item.game_type == "maior_menor_elementos":
        return [f"element:{_element(n)['symbol']}" for n in item.payload["options"]]
    if item.game_type == "fronteiras":
        return [f"country:{item.answer['from']}", f"country:{item.answer['to']}"]
    if item.subject == "geografia":
        return [f"country:{name}"]
    if item.subject == "portugues":
        return [f"word:{word}" for word in item.answer["values"]]
    if item.subject != "quimica":
        return []
    concept = [f"concept:{CHEMISTRY[kind]}"] if kind in CHEMISTRY else []
    return concept + ([f"element:{name}"] if name in chemistry.BY_SYMBOL else [])


def _country(name: str) -> dict:
    return geography.BY_NAME[geography.normalize(name)]


def _element(name: str) -> dict:
    return chemistry.BY_NAME[chemistry.normalize(name)]


def cut(text: str, limit: int = MAX_SUMMARY) -> str:
    """Frases inteiras até o limite; a primeira sempre entra."""
    sentences = re.split(r"(?<=[a-zà-ú0-9)\]%”\"]{2}[.!?])\s+(?=[A-ZÀ-Ú])", text.replace("\n", " "))
    result = sentences[0]
    for sentence in sentences[1:]:
        if len(result) + len(sentence) >= limit:
            break
        result += " " + sentence
    return result


def cards(item: Item) -> list[dict]:
    return [_card(topic) for topic in topics(item) if topic in SOURCES]


def _card(topic: str) -> dict:
    kind, _, name = topic.partition(":")
    source = SOURCES[topic]
    written = CARDS.get(topic)
    card = {
        "title": source["title"],
        "facts": [],
        "summary": None,
        "meanings": None,
        "url": source["url"],
        "source": "Wikcionário" if kind == "word" else "Wikipédia",
        "rewritten": written is not None,
        "shape": None,
        "element": None,
    }
    if kind == "word":
        card["meanings"] = source["meanings"][:3]
    else:
        card["summary"] = written["summary"] if written else cut(source["text"])
    if kind == "concept":
        card["title"] = name.split(" (")[0]
    if kind == "country":
        country = geography.COUNTRIES[name]
        card["title"] = country["names"][0]
        card["facts"] = _country_facts(country)
        if geography.shape_path(name).exists():
            card["shape"] = name
    if kind == "element":
        element = chemistry.BY_SYMBOL[name]
        card["title"] = element["names"][0].capitalize()
        card["facts"] = _element_facts(element)
        card["element"] = element["number"]
    return card


def _country_facts(country: dict) -> list[tuple[str, str]]:
    neighbours = [geography.COUNTRIES[c] for c in country["borders"] if c in geography.COUNTRIES]
    facts = {
        "Capital": next(iter(country["capitals"]), ""),  # as outras são grafias aceitas
        "Continente": geography.REGIONS[country["region"]],
        "População": compare.people(country["population"]),
        "Área": f"{compare.thousands(country['area'])} km²" if country["area"] >= 1 else "",
        "Vizinhos": ", ".join(sorted(c["names"][0] for c in neighbours)) or "Nenhum por terra",
    }
    return [(label, value) for label, value in facts.items() if value]


def _element_facts(element: dict) -> list[tuple[str, str]]:
    number = element["number"]
    place = chemistry.group(number)
    melting = element["melting"]
    facts = {
        "Símbolo": element["symbol"],
        "Número atômico": str(number),
        "Período e grupo": f"{chemistry.period(number)} e {place or 'sem grupo'}",
        "Massa atômica": f"{element['mass']:.2f}".replace(".", ","),
        "Ponto de fusão": compare.celsius(melting) if melting else "",
    }
    return [(label, value) for label, value in facts.items() if value]


def practice_keys(item: Item) -> list[str]:
    """Chaves dos itens que praticam o primeiro tema de país ou elemento."""
    for topic in topics(item):
        kind, _, name = topic.partition(":")
        if kind in PRACTICE:
            return [f"{question}:{name}" for question in PRACTICE[kind]]
    return []


def practice_prefix(item: Item) -> str | None:
    """Itens de química sobre um conceito, como 'mass:'."""
    kind = item.answer.get("key", "").split(":")[0]
    return f"{kind}:" if item.subject == "quimica" and kind in CHEMISTRY else None


def can_practice(item: Item) -> bool:
    return bool(item.answer.get("topic") or practice_prefix(item) or practice_keys(item))
