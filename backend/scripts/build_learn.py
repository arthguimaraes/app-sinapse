"""Baixa os textos do Aprender conteúdo e grava app/data/learn_sources.json.

Uso, na pasta backend: .venv\\Scripts\\python -m scripts.build_learn

Fontes: Wikipédia e Wikcionário em português, CC BY-SA 4.0. As consultas são espaçadas e respeitam
o Retry-After: a Wikimedia limita quem pede rápido demais.
"""

import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request

from app import learn
from app.chemistry import ELEMENTS
from app.geography import COUNTRIES
from app.words import ANSWERS
from scripts.html_text import html_to_text

# O nome sozinho leva a uma página de desambiguação, a outro assunto ou a nada.
TITLES = {
    "Granada": "Granada (país)",
    "Mercúrio": "Mercúrio (elemento químico)",
    "Índio": "Índio (elemento químico)",
    "Tântalo": "Tântalo (elemento químico)",
    "Rádio": "Rádio (elemento químico)",
    "Hôlmio": "Hólmio",
    "Micronésia": "Estados Federados da Micronésia",
}


def api(host: str, titles: list[str], **params) -> tuple[dict, dict]:
    """Páginas por título e o título final de cada pedido."""
    params |= {"action": "query", "format": "json", "formatversion": 2, "redirects": 1,
               "titles": "|".join(titles)}  # fmt: skip
    url = f"https://{host}/w/api.php?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers={"User-Agent": "educational-app/0.1"})
    for _ in range(6):
        time.sleep(4)
        try:
            with urllib.request.urlopen(request, timeout=60) as response:
                query = json.load(response)["query"]
            break
        except urllib.error.HTTPError as error:
            if error.code != 429:
                raise
            time.sleep(int(error.headers.get("Retry-After") or 30))
    else:
        raise SystemExit("A Wikimedia continua limitando as consultas. Tente mais tarde.")
    final = {title: title for title in titles}
    for step in ("normalized", "redirects"):
        moves = {m["from"]: m["to"] for m in query.get(step, [])}
        final = {title: moves.get(now, now) for title, now in final.items()}
    return {page["title"]: page for page in query["pages"]}, final


def chunks(values: list, size: int):
    return (values[i : i + size] for i in range(0, len(values), size))


def page_url(host: str, title: str) -> str:
    return f"https://{host}/wiki/{urllib.parse.quote(title.replace(' ', '_'))}"


NOISE = re.compile(r"pronúncia|pronunciad|AFI|transl|romaniz|\[|[^\x00-\u024f\u2000-\u2bff]")


def drop_parentheses(text: str) -> str:
    """Tira parênteses vazios, com pronúncia ou com outro alfabeto, mesmo aninhados."""
    result, start, depth = "", 0, 0
    for i, c in enumerate(text):
        if c == "(":
            if depth == 0:
                result, start = result + text[start:i], i
            depth += 1
        elif c == ")" and depth:
            depth -= 1
            if depth == 0:
                inside = text[start + 1 : i]
                if inside.strip() and not NOISE.search(inside):
                    result += text[start : i + 1]
                start = i + 1
    return result + text[start:]


def clean_extract(html: str) -> str:
    text = re.sub(r"[\u200b\u2060-\u2064]", "", html_to_text(html)).replace("\xa0", " ")
    text = drop_parentheses(re.sub(r"\[(?:carece de fontes|[^\]]{0,30}\?)\]\??", "", text))
    text = re.sub(r"[ \t]+", " ", re.sub(r"\s*\n\s*", "\n", text))
    return re.sub(r" ([,.;:])", r"\1", text).strip()


def wikipedia(wanted: dict[str, str]) -> dict:
    host = "pt.wikipedia.org"
    result = {}
    for part in chunks(list(wanted.items()), 20):
        titles = [title for _, title in part]
        pages, final = api(host, titles, prop="extracts|pageprops", ppprop="disambiguation",
                           exintro=1, exlimit=20)  # fmt: skip
        for topic, title in part:
            page = pages.get(final[title], {})
            text = clean_extract(page.get("extract", ""))
            if 0 < len(text) < 200:  # a introdução tem uma frase só: usa o começo do artigo
                full, _ = api(host, [page["title"]], prop="extracts", exlimit=1)
                text = learn.cut(clean_extract(full[page["title"]]["extract"]), 1500)
            if len(text) < 100 or "disambiguation" in page.get("pageprops", {}):
                print("sem texto:", topic, title)
                continue
            result[topic] = {"title": page["title"], "url": page_url(host, page["title"]),
                             "text": text}  # fmt: skip
    return result


def clean_gloss(line: str) -> str:
    line = re.sub(r"<ref.*?(?:</ref>|/>)|<!--.*?-->|<[^>]+>", "", line)
    line = re.sub(r"\{\{escopo2?\|(?:pt\|)?([^{}]*)\}\}",
                  lambda m: f"({', '.join(m[1].split('|'))})", line, flags=re.I)  # fmt: skip
    line = re.sub(r"\{\{(?:l|link|link preto|ligar)\|(?:pt\|)?([^{}|]*)[^{}]*\}\}", r"\1", line)
    line = re.sub(r"\{\{[^{}]*\}\}", "", line)
    line = re.sub(r"\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]", r"\1", line)
    return re.sub(r"\s+", " ", line.replace("'''", "").replace("''", "")).strip(" ;:")


def wiktionary() -> dict:
    host = "pt.wiktionary.org"
    result = {}
    for part in chunks(ANSWERS, 50):
        pages, final = api(host, part, prop="revisions", rvprop="content", rvslots="main")
        for word in part:
            revisions = pages.get(final[word], {}).get("revisions")
            text = revisions[0]["slots"]["main"]["content"] if revisions else ""
            section = re.search(
                r"^=\s*(?:\{\{-pt-\}\}|Português)\s*=\s*$(.*?)(?=^=[^=]|\Z)", text, re.S | re.M
            )
            lines = re.findall(r"^#+\s*([^*:#\s].*)", section[1], re.M) if section else []
            meanings = [gloss for gloss in map(clean_gloss, lines) if len(gloss) > 3]
            if not meanings:
                print("sem definição:", word)
                continue
            result[f"word:{word}"] = {"title": word, "url": page_url(host, word),
                                      "meanings": meanings[:10]}  # fmt: skip
    return result


def main() -> None:
    wanted = {f"country:{c['code']}": c["names"][0] for c in COUNTRIES.values()}
    wanted |= {f"element:{e['symbol']}": e["names"][0].capitalize() for e in ELEMENTS}
    wanted = {topic: TITLES.get(title, title) for topic, title in wanted.items()}
    wanted |= {f"concept:{title}": title for title in learn.CONCEPTS}
    sources = wikipedia(wanted) | wiktionary()
    learn.SOURCES_FILE.write_text(
        json.dumps(sources, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )
    print(len(sources), "temas")


if __name__ == "__main__":
    main()
