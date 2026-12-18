"""Gera app/data/english.json: vocabulário com tradução e palavras do Termo EN.

Uso, na pasta backend: .venv/Scripts/python -m scripts.build_english

Fontes: FrequencyWords (CC BY-SA 4.0), FreeDict eng-por (GPL 2+) e dwyl/english-words (Unlicense).
"""

import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "app" / "data" / "english.json"
GITHUB = "https://raw.githubusercontent.com"
FREQUENCY = f"{GITHUB}/hermitdave/FrequencyWords/master/content/2018/en/en_50k.txt"
PORTUGUESE = f"{GITHUB}/hermitdave/FrequencyWords/master/content/2018/pt_br/pt_br_50k.txt"
FREEDICT = f"{GITHUB}/freedict/fd-dictionaries/master/eng-por/eng-por.tei"
WORDS = f"{GITHUB}/dwyl/english-words/master/words_alpha.txt"
TEI = "{http://www.tei-c.org/ns/1.0}"
TOP = 5000  # das mais comuns
COMMON_PT = 20_000  # tradução fora das mais comuns é rara, antiga ou erro de digitação
# Palavrões e termos ofensivos não entram como resposta.
RUDE = re.compile(r"fuck|shit|bitch|cunt|whore|slut|nigg|fag|dick|cock|puss|tits|porn|rape|penis|negro")


def fetch(url: str) -> str:
    request = urllib.request.Request(url, headers={"User-Agent": "educational-app/0.1"})
    with urllib.request.urlopen(request, timeout=90) as response:
        return response.read().decode("utf-8")


def translations() -> dict[str, list[str]]:
    result: dict[str, list[str]] = {}
    for entry in ET.fromstring(fetch(FREEDICT)).iter(f"{TEI}entry"):
        word = entry.findtext(f".//{TEI}orth") or ""
        quotes = [" ".join((q.text or "").split()) for q in entry.iter(f"{TEI}quote")]
        result.setdefault(word, []).extend(q for q in quotes if q)
    return result


def main() -> None:
    meanings = translations()
    rank = {line.split()[0]: i for i, line in enumerate(fetch(FREQUENCY).splitlines())}
    common = {line.split()[0]: i for i, line in enumerate(fetch(PORTUGUESE).splitlines())}

    def rarity(meaning: str) -> int:
        return max(common.get(word, 99_999) for word in re.split(r"[ -]", meaning))

    vocabulary = []
    for word, position in rank.items():
        # Só traduções curtas: as longas são definições, que ninguém digitaria.
        short = [m for m in dict.fromkeys(meanings.get(word, [])) if len(m.split()) <= 2]
        short = sorted((m for m in short if rarity(m) < COMMON_PT), key=rarity)
        if position < TOP and len(word) > 2 and word.isalpha() and short and not RUDE.search(word):
            vocabulary.append({"en": word, "pt": short[:6], "rank": position})
    guesses = sorted(
        w for w in fetch(WORDS).split() if len(w) == 5 and (w in rank or w in meanings)
    )
    data = {"vocabulary": vocabulary, "guesses": guesses}
    lines = ",\n".join(json.dumps(v, ensure_ascii=False) for v in vocabulary)
    OUTPUT.write_text(
        f'{{"vocabulary": [\n{lines}\n],\n"guesses": {json.dumps(" ".join(guesses))}}}\n',
        encoding="utf-8",
        newline="\n",
    )
    five = sum(len(v["en"]) == 5 for v in data["vocabulary"])
    print(len(vocabulary), "palavras;", five, "de 5 letras;", len(guesses), "palpites")


if __name__ == "__main__":
    main()
