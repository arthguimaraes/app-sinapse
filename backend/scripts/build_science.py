"""Gera app/data/bodies.json (JPL/NASA) e app/data/species.json (GBIF e Wikidata).

Uso, na pasta backend: .venv/Scripts/python -m scripts.build_science
"""

import html
import json
import re
import time
import urllib.request
from collections import Counter
from pathlib import Path

from scripts.build_events import get, text

DATA = Path(__file__).resolve().parent.parent / "app" / "data"
JPL = "https://ssd.jpl.nasa.gov"
GBIF = "https://api.gbif.org/v1/species/"
SPARQL = "https://query.wikidata.org/sparql"
MIN_LINKS = 75
PER_CLASS = 60  # sem isto, metade da lista seria de aves pouco conhecidas
RANKS = ("kingdom", "phylum", "class", "order", "family")
PLANETS = {
    "Mercury": "Mercúrio", "Venus": "Vênus", "Earth": "Terra", "Mars": "Marte",
    "Jupiter": "Júpiter", "Saturn": "Saturno", "Uranus": "Urano", "Neptune": "Netuno",
    "Ceres": "Ceres", "Pluto": "Plutão", "Eris": "Éris", "Makemake": "Makemake",
    "Haumea": "Haumea",
}  # fmt: skip
MOONS = {
    "Moon": "Lua", "Phobos": "Fobos", "Deimos": "Deimos", "Io": "Io", "Europa": "Europa",
    "Ganymede": "Ganimedes", "Callisto": "Calisto", "Mimas": "Mimas", "Enceladus": "Encélado",
    "Tethys": "Tétis", "Dione": "Dione", "Rhea": "Reia", "Titan": "Titã", "Iapetus": "Jápeto",
    "Ariel": "Ariel", "Umbriel": "Umbriel", "Titania": "Titânia", "Oberon": "Oberon",
    "Miranda": "Miranda", "Triton": "Tritão", "Charon": "Caronte",
}  # fmt: skip
DWARFS = {"Ceres", "Pluto", "Eris", "Makemake", "Haumea"}
G = 6.6743e-20  # km³/(kg·s²)
# O GBIF separa os répteis em várias classes e deixa a maioria dos peixes sem classe.
REPTILES = {"Squamata", "Testudines", "Crocodylia", "Sphenodontia"}
NO_CLASS = {"Chordata": "Actinopterygii"}
TAXA = {
    "Animalia": "Animais", "Plantae": "Plantas", "Fungi": "Fungos", "Bacteria": "Bactérias",
    "Reptilia": "Répteis", "Actinopterygii": "Peixes de nadadeiras raiadas",
    "Aves": "Aves",
    "Chordata": "Cordados",
    "Arthropoda": "Artrópodes",
    "Tracheophyta": "Plantas vasculares",
    "Magnoliopsida": "Dicotiledôneas",
    "Liliopsida": "Monocotiledôneas",
    "Elasmobranchii": "Tubarões e raias",
    "Poaceae": "Gramíneas",
    "Coleoptera": "Besouros",
    "Passeriformes": "Pássaros",
    "Hyaenidae": "Hienas",
}  # fmt: skip


def rows(url: str) -> list[list[str]]:
    request = urllib.request.Request(url, headers={"User-Agent": "educational-app/0.1"})
    with urllib.request.urlopen(request, timeout=90) as response:
        page = response.read().decode("utf-8", "replace")
    return [
        [
            html.unescape(re.sub(r"<[^>]+>", " ", cell)).strip()
            for cell in re.findall(r"<t[dh].*?</t[dh]>", row, re.S)
        ]
        for row in re.findall(r"<tr.*?</tr>", page, re.S)
    ]


def number(cell: str) -> float:
    return float(re.match(r"-?[\d.]+", cell).group())


def bodies() -> list[dict]:
    found = []
    distance = {}
    for row in rows(f"{JPL}/planets/phys_par.html"):
        if row[0] not in PLANETS or len(row) < 11:
            continue
        dwarf = row[0] in DWARFS
        mass = number(row[3]) * (1e18 if dwarf else 1e24)
        years = number(row[6])
        distance[row[0]] = years ** (2 / 3)  # terceira lei de Kepler, em unidades astronômicas
        radius = number(row[2])
        # A da tabela é no equador e desconta a rotação; esta é comparável à das luas.
        found.append({"name": PLANETS[row[0]], "kind": "planeta-anão" if dwarf else "planeta",
                      "radius": radius, "mass": mass, "gravity": 1000 * G * mass / radius**2,
                      "distance": distance[row[0]], "density": number(row[4]),
                      "day": number(row[5]), "year": years, "parent": None})  # fmt: skip
    for row in rows(f"{JPL}/sats/phys_par/"):
        if len(row) < 6 or row[1] not in MOONS:
            continue
        gm, radius = number(row[3]), number(row[4])
        found.append({"name": MOONS[row[1]], "kind": "lua", "radius": radius, "mass": gm / G,
                      "gravity": 1000 * gm / radius**2, "distance": distance[row[0]],
                      "density": number(row[5]), "day": None, "year": None,
                      "parent": PLANETS[row[0]]})  # fmt: skip
    assert len(found) == len(PLANETS) + len(MOONS), len(found)
    return found


def gbif(key: str) -> dict:
    time.sleep(0.2)
    request = urllib.request.Request(GBIF + key, headers={"User-Agent": "educational-app/0.1"})
    with urllib.request.urlopen(request, timeout=90) as response:
        return json.load(response)


def sparql(query: str) -> list[dict]:
    result = get(SPARQL, query=query, format="json")["results"]["bindings"]
    return [{k: v["value"] for k, v in row.items()} for row in result]


def species() -> list[dict]:
    found = sparql(f"""SELECT ?t ?gbif ?latin ?links WHERE {{
      ?t wikibase:sitelinks ?links. hint:Prior hint:rangeSafe true.
      FILTER(?links >= {MIN_LINKS})
      ?t wdt:P105 wd:Q7432; wdt:P846 ?gbif; wdt:P225 ?latin. }}""")
    print(len(found), "espécies")
    ids = sorted({row["t"].split("/")[-1] for row in found})
    names = {}
    for start in range(0, len(ids), 50):
        page = get("https://www.wikidata.org/w/api.php", action="wbgetentities", format="json",
                   ids="|".join(ids[start : start + 50]), languages="pt-br|pt", props="labels")  # fmt: skip
        names |= {key: text(entity, "labels") for key, entity in page["entities"].items()}
    result = {}
    for row in found:
        name = names[row["t"].split("/")[-1]]
        genus = row["latin"].split()[0].lower()
        if not name or genus in name.lower():
            continue  # sem nome popular em português
        with_ranks = gbif(row["gbif"])
        ranks = [with_ranks.get(rank) for rank in RANKS]
        if ranks[2] in REPTILES:
            ranks[2] = "Reptilia"
        ranks[2] = ranks[2] or NO_CLASS.get(ranks[1])
        if all(ranks):
            result[name.lower()] = {"name": name[0].upper() + name[1:], "latin": row["latin"],
                                    "links": int(row["links"]), "ranks": ranks}  # fmt: skip
    taxa = sorted({taxon for s in result.values() for taxon in s["ranks"]})
    labels = {}
    for start in range(0, len(taxa), 100):
        values = " ".join(f'"{taxon}"' for taxon in taxa[start : start + 100])
        for row in sparql(f"""SELECT ?latin ?br ?pt WHERE {{ VALUES ?latin {{ {values} }}
            ?t wdt:P225 ?latin. OPTIONAL {{ ?t rdfs:label ?br FILTER(LANG(?br) = "pt-br") }}
            OPTIONAL {{ ?t rdfs:label ?pt FILTER(LANG(?pt) = "pt") }} }}"""):
            name = row.get("br") or row.get("pt")
            if name:
                labels[row["latin"]] = name
    labels |= TAXA
    for entry in result.values():
        entry["ranks"] = [
            taxon
            if labels.get(taxon, taxon).lower() == taxon.lower()
            else f"{labels[taxon][0].upper()}{labels[taxon][1:]} ({taxon})"
            for taxon in entry["ranks"]
        ]
    kept, per_class = [], Counter()
    for entry in sorted(result.values(), key=lambda s: -s["links"]):
        per_class[entry["ranks"][2]] += 1
        if per_class[entry["ranks"][2]] <= PER_CLASS:
            kept.append(entry)
    return kept


def save(name: str, entries: list[dict]) -> None:
    lines = ",\n".join(json.dumps(e, ensure_ascii=False) for e in entries)
    (DATA / name).write_text(f"[\n{lines}\n]\n", encoding="utf-8", newline="\n")
    print(name, len(entries))


if __name__ == "__main__":
    save("bodies.json", bodies())
    save("species.json", species())
