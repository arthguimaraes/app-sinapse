"""Leva os textos do Aprender conteúdo para um chat do Claude reescrever, e traz de volta.

Uso, na pasta backend:
    .venv\\Scripts\\python -m scripts.write_learn export   (cria cartoes/parte-01.txt, ...)
    .venv\\Scripts\\python -m scripts.write_learn import   (lê cartoes/resposta*.txt)

A importação só aceita o que passa nas conferências e grava app/data/learn_cards.json. Exportar de
novo gera apenas os cartões que ainda faltam. As palavras do Termo ficam com o texto do Wikcionário.
"""

import json
import re
import sys
from pathlib import Path

from app import learn

FOLDER = Path(__file__).resolve().parents[2] / "cartoes"
PER_FILE = 40  # mais que isso, a resposta do chat pode ser cortada
MAX_SOURCE = 1500
HEADER = re.compile(r"^[^\w\n]*((?:country|element|concept):[^\]\n*`]+)[^\w\n]*$", re.M)

INSTRUCTIONS = """Reescreva cada fonte abaixo como um cartão de estudo em português do Brasil, para \
um jovem curioso. São {count} cartões: faça todos, na ordem, sem pular nem resumir a lista.

Regras:
- Use somente fatos que estão na fonte. Não acrescente nada de memória, nem números, datas ou \
exemplos. Se a fonte for pobre, escreva menos.
- De 3 a 5 frases, com 250 a 500 caracteres, em um parágrafo só.
- Comece pela ideia principal, em palavras simples, e explique os termos técnicos que usar.
- Grafia brasileira: elétron, atômico, Irã. Sem Markdown, sem opinião.
- country: conte o que marca o país (lugar, natureza, história, povo, economia). Deixe de fora \
capital, população, área e lista de vizinhos.
- element: conte como ele é, onde aparece e para que serve. Deixe de fora número atômico, massa, \
grupo e período.
- concept: diga o que é e para que serve. Use só fórmulas simples que estejam na fonte, com símbolos \
comuns: x², √9, 1/2.

Responda só com os cartões, dentro de um único bloco de código, neste formato exato, repetindo o \
código entre colchetes de cada um:

[country:XXX]
Texto do cartão.

[element:Xx]
Texto do cartão.

FONTES
"""


def _numbers(text: str) -> set[str]:
    return {re.sub(r"\D", "", n) for n in re.findall(r"\d[\d.,\u00a0 ]*", text)}


def problem(topic: str, summary: str) -> str | None:
    """Barra o que dá para conferir sem outro modelo: tamanho, formatação e número inventado."""
    if topic not in learn.SOURCES:
        return "código desconhecido"
    if not 80 <= len(summary) <= 750:
        return f"{len(summary)} caracteres"
    if re.search(r"\*\*|^#|^- |<|https?:", summary, re.M):
        return "formatação"
    if invented := _numbers(summary) - _numbers(learn.SOURCES[topic]["text"]):
        return f"números fora da fonte: {', '.join(sorted(invented))}"
    return None


def parse(text: str) -> dict[str, str]:
    """Código do cartão -> texto."""
    _, *parts = HEADER.split(text.replace("```", ""))
    return {
        topic: " ".join(summary.split())
        for topic, summary in zip(parts[::2], parts[1::2], strict=True)
    }


def export_files() -> None:
    pending = [t for t, s in learn.SOURCES.items() if "text" in s and t not in learn.CARDS]
    FOLDER.mkdir(exist_ok=True)
    for old in FOLDER.glob("parte-*.txt"):
        old.unlink()
    for number, start in enumerate(range(0, len(pending), PER_FILE), 1):
        part = pending[start : start + PER_FILE]
        sources = "\n\n".join(
            f"[{t}]\nTema: {learn.SOURCES[t]['title']}\n"
            f"{learn.cut(learn.SOURCES[t]['text'], MAX_SOURCE)}"
            for t in part
        )
        text = INSTRUCTIONS.format(count=len(part)) + "\n" + sources + "\n"
        (FOLDER / f"parte-{number:02}.txt").write_text(text, encoding="utf-8")
        print(f"parte-{number:02}.txt: {len(part)} cartões")


def import_files() -> None:
    accepted, rejected = 0, []
    for path in sorted(FOLDER.glob("resposta*.txt")):
        for topic, summary in parse(path.read_text(encoding="utf-8-sig")).items():
            if reason := problem(topic, summary):
                rejected.append(f"{path.name} {topic}: {reason}")
                continue
            learn.CARDS[topic] = {"summary": summary, "generated_by": "claude (chat)"}
            accepted += 1
    learn.CARDS_FILE.write_text(
        json.dumps(learn.CARDS, ensure_ascii=False, indent=1, sort_keys=True) + "\n",
        encoding="utf-8",
    )
    missing = sum("text" in s and t not in learn.CARDS for t, s in learn.SOURCES.items())
    print(f"{accepted} aceitos, {len(rejected)} recusados, {missing} faltando.", *rejected, sep="\n")


if __name__ == "__main__":
    commands = {"export": export_files, "import": import_files}
    if len(sys.argv) != 2 or sys.argv[1] not in commands:
        raise SystemExit(__doc__)
    commands[sys.argv[1]]()
