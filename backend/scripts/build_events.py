"""Baixa os eventos dos jogos de história e grava app/data/events.json.

Uso, na pasta backend: .venv\\Scripts\\python -m scripts.build_events

Fonte: Wikidata (CC0). Só entram tipos de evento com data clara, conhecidos em muitos idiomas.
"""

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "app" / "data" / "events.json"
MIN_LINKS = 40  # em quantos projetos da Wikimedia o evento aparece: mede o quanto é conhecido
LAST_YEAR = 2005  # o quiz não cobre eventos recentes

KINDS = {
    "Q198": "guerra", "Q8465": "guerra civil", "Q178561": "batalha", "Q188055": "cerco",
    "Q10931": "revolução", "Q124734": "rebelião", "Q45382": "golpe", "Q131569": "tratado",
    "Q625994": "conferência", "Q3199915": "massacre", "Q41397": "genocídio", "Q7944": "terremoto",
    "Q7692360": "erupção", "Q44512": "epidemia", "Q12184": "pandemia", "Q168247": "fome",
    "Q752783": "voo espacial", "Q12546": "cruzada", "Q180684": "conflito",
    "Q2401485": "expedição", "Q906512": "naufrágio", "Q831663": "campanha", "Q7283": "cruzada",
}  # fmt: skip

# Fora dos tipos acima, escolhidos à mão. O nome é nosso; a data vem do Wikidata, na propriedade
# indicada (sem ela, início e fim do evento).
CHOSEN = {
    "brasil": {
        "Q1548600": ("Independência do Brasil", "P585"),
        "Q2294549": ("Proclamação da República do Brasil", "P585"),
        "Q1519167": ("Lei Áurea", "P577"),
        "Q1812241": ("Lei do Ventre Livre", "P577"),
        "Q2634783": ("Revolução que levou Vargas ao poder", "P585"),
        "Q209297": ("Guerra dos Farrapos", None),
        "Q4571496": ("Golpe militar no Brasil", "P585"),
        "Q2633080": ("Semana de Arte Moderna", None),
        "Q2880458": ("Balaiada", None),
        "Q4403481": ("Sabinada", None),
        "Q2993386": ("Conjuração Baiana", None),
        "Q692752": ("Revolução Pernambucana", None),
        "Q977981": ("Confederação do Equador", "P585"),
        "Q2592295": ("Revolução Constitucionalista de São Paulo", None),
        "Q288251": ("Guerra da Cisplatina", None),
        "Q1298798": ("Revolta da Chibata", None),
        "Q2027494": ("Intentona Comunista", "P585"),
        "Q2386422": ("Constituição brasileira atual", "P577"),
        "Q2995067": ("Primeira Constituição do Brasil", "P577"),
        "Q10303008": ("Insurreição Pernambucana", None),
        "Q3119045": ("Guerra dos Mascates", None),
    },
    "marco": {
        "Q361": ("Primeira Guerra Mundial", None),
        "Q362": ("Segunda Guerra Mundial", None),
        "Q8740": ("Guerra do Vietnã", None),
        "Q69163529": ("Queda do Muro de Berlim", "P585"),
        "Q6539": ("Tomada da Bastilha", "P585"),
        "Q10806": ("Ataques de 11 de setembro", "P585"),
        "Q486": ("Acidente nuclear de Chernobil", "P585"),
        "Q46362": ("Congresso de Viena", None),
        "Q12519": ("Magna Carta", "P571"),
        "Q8736": ("Tratado de Versalhes", "P585"),
        "Q201684": ("Quebra da Bolsa de Nova York", None),
        "Q51649": ("Primeira Cruzada", None),
        "Q127912": ("Declaração de Independência dos Estados Unidos", "P585"),
        "Q5167679": ("Dissolução da União Soviética", "P585"),
        "Q7813": ("Declaração Universal dos Direitos Humanos", "P571"),
        "Q1065": ("Fundação da ONU", "P571"),
        "Q172991": ("Concílio de Trento", None),
        "Q133331": ("Primeiro Concílio de Niceia", None),
        "Q180764": ("Édito de Milão", "P577"),
        "Q150995": ("Paz de Vestfália", "P585"),
        "Q164679": ("Grande Incêndio de Londres", None),
        "Q239344": ("Marcha do Sal, de Gandhi", "P585"),
        "Q178275": ("Gripe espanhola", None),
    },
    "ciência": {
        "Q43653": ("Pouso da Apollo 11 na Lua", "P619"),
        "Q80811": ("Lançamento do Sputnik 1", "P619"),
        "Q182524": ("Voo de Gagarin na Vostok 1", "P619"),
        "Q2513": ("Lançamento do telescópio Hubble", "P619"),
        "Q324": ("Descoberta de Urano", "P575"),
        "Q332": ("Descoberta de Netuno", "P575"),
        "Q339": ("Descoberta de Plutão", "P575"),
        "Q596": ("Descoberta de Ceres", "P575"),
        "Q11035": ("Invenção do telefone", "P575"),
        "Q12190": ("Descoberta da penicilina", "P575"),
        "Q5339": ("Invenção do transistor", "P575"),
        "Q80728": ("Invenção da dinamite", "P575"),
        "Q466": ("Criação da World Wide Web", "P575"),
        "Q7973": ("Invenção do para-raios", "P575"),
        "Q116434": ("Invenção do fonógrafo", "P575"),
        "Q2225": ("Descoberta do elétron", "P575"),
        "Q2348": ("Descoberta do nêutron", "P575"),
        "Q1128": ("Descoberta do elemento rádio", "P575"),
        "Q5297": ("Lançamento do primeiro microprocessador", "P575"),
        "Q79757": ("Invenção do barômetro", "P575"),
        "Q663273": ("Invenção da pilha voltaica", "P575"),
        "Q38867": ("Invenção do laser", "P575"),
        "Q10693": ("Tabela periódica de Mendeleev", "P571"),
        "Q48584": ("Descoberta da Pedra de Roseta", "P575"),
    },
}
BRAZIL_LINKS = 80  # pouco conhecidos no mundo, mas não para quem estudou no Brasil

# Conferidos na lista: nome vandalizado, evento repetido, ainda em curso, ou data que não bate.
SKIP = {
    "Q989115", "Q12199", "Q382116", "Q11264", "Q169072", "Q1413732", "Q243620", "Q185729",
    "Q85125", "Q205073", "Q1676845", "Q2092093", "Q735349", "Q817206", "Q49097", "Q529723",
    "Q844886",
}  # fmt: skip
# Descrição errada ou truncada na fonte.
NO_ABOUT = {"Q1238338", "Q49100", "Q335288", "Q2995067", "Q7973", "Q2348", "Q133331"}
BRAZILIAN = {
    "Sismo": "Terremoto", "Moscovo": "Moscou", "Leninegrado": "Leningrado",
    "Helsínquia": "Helsinque", "Coligação": "Coalizão",
}  # fmt: skip


def get(url: str, **params) -> dict:
    request = urllib.request.Request(
        f"{url}?{urllib.parse.urlencode(params)}", headers={"User-Agent": "educational-app/0.1"}
    )
    for _ in range(6):
        time.sleep(4)
        try:
            with urllib.request.urlopen(request, timeout=90) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
            time.sleep(int(error.headers.get("Retry-After") or 30))
    raise SystemExit("A Wikimedia continua limitando as consultas. Tente mais tarde.")


def find(kind: str) -> dict[str, int]:
    query = f"""SELECT ?e ?n WHERE {{ ?e wdt:P31 wd:{kind} ; wikibase:sitelinks ?n .
                FILTER(?n >= {MIN_LINKS}) }}"""
    rows = get("https://query.wikidata.org/sparql", query=query, format="json")
    return {
        r["e"]["value"].split("/")[-1]: int(r["n"]["value"]) for r in rows["results"]["bindings"]
    }


def years(entity: dict, prop: str) -> set[int]:
    """Anos da propriedade, só da melhor classificação e com precisão de ano ou mais fina."""
    claims = [c for c in entity["claims"].get(prop, []) if c["rank"] != "deprecated"]
    claims = [c for c in claims if c["rank"] == "preferred"] or claims
    values = [c["mainsnak"]["datavalue"]["value"] for c in claims if "datavalue" in c["mainsnak"]]
    if any(v["precision"] < 9 for v in values):
        return set()
    return {int(v["time"][:5] if v["time"][5] == "-" else v["time"].split("-")[0]) for v in values}


def text(entity: dict, field: str) -> str:
    values = entity[field]
    return next((values[lang]["value"] for lang in ("pt-br", "pt") if lang in values), "")


def clean_name(name: str) -> tuple[str, set[int]]:
    """Tira do nome os anos, que entregariam a resposta, e os devolve à parte."""
    dates = {int(y) for y in re.findall(r"\d{3,4}", name)}
    name = re.sub(r"\s*\([\d\s–-]+\)|\s+(?:de|em)\s+\d{3,4}(?:\s*[–-]\s*\d{2,4})?", "", name)
    for old, new in BRAZILIAN.items():
        name = name.replace(old, new)
    return name[:1].upper() + name[1:], dates


def event(entity: dict, links: int, kind: str) -> dict | None:
    """Datas divergentes na própria fonte deixam o evento de fora."""
    if chosen := CHOSEN.get(kind):
        name, prop = chosen[entity["id"]]
        dates = set()
    else:
        name, dates = clean_name(text(entity, "labels"))
        prop = None
    start = years(entity, prop) if prop else years(entity, "P580") or years(entity, "P585")
    end = set() if prop else years(entity, "P582")
    if not name or len(start) != 1 or len(end) > 1 or max(start | end) > LAST_YEAR:
        return None
    (year,) = start
    last = next(iter(end), year)
    if last < year or (dates and year not in dates) or re.search(r"\d{3}", name):
        return None
    about = text(entity, "descriptions")
    told = {int(y) for y in re.findall(r"\d{3,4}", about)}
    if len(about) < 30 or entity["id"] in NO_ABOUT or not told <= {abs(year), abs(last)}:
        about = ""
    return {"id": entity["id"], "name": name, "kind": kind, "year": year, "end": last,
            "links": links, "about": about}  # fmt: skip


def main() -> None:
    found = {}
    for code, kind in KINDS.items():
        rows = find(code)
        print(kind, len(rows))
        for entity, links in rows.items():
            found.setdefault(entity, (links, kind))
    for kind, chosen in CHOSEN.items():
        found |= {entity: (0, kind) for entity in chosen}
    ids = sorted(found.keys() - SKIP)
    events = []
    for start in range(0, len(ids), 50):
        page = get("https://www.wikidata.org/w/api.php", action="wbgetentities", format="json",
                   ids="|".join(ids[start : start + 50]), languages="pt-br|pt",
                   props="labels|descriptions|claims|sitelinks")  # fmt: skip
        for entity in page["entities"].values():
            links, kind = found[entity["id"]]
            links = BRAZIL_LINKS if kind == "brasil" else links or len(entity["sitelinks"])
            if built := event(entity, links, kind):
                events.append(built)
            elif kind in CHOSEN:
                print("sem data única:", CHOSEN[kind][entity["id"]][0])
    # Sem o ano, "Guerra Russo-Turca" seria cinco guerras: os nomes repetidos saem todos.
    times = Counter(e["name"] for e in events)
    events = sorted(
        (e for e in events if times[e["name"]] == 1), key=lambda e: (e["year"], e["id"])
    )
    lines = ",\n".join(json.dumps(e, ensure_ascii=False) for e in events)
    OUTPUT.write_text(f"[\n{lines}\n]\n", encoding="utf-8")
    print(len(events), "eventos de", len(ids))


if __name__ == "__main__":
    main()
