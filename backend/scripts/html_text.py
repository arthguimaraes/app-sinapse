"""Converte o HTML da Wikipédia em texto, sem perder expoentes, frações e raízes."""

import re
from html.parser import HTMLParser

VOID = {"br", "img", "hr", "link", "meta", "wbr", "input", "source"}
SKIP = {"style", "script", "annotation", "annotation-xml"}
PLAIN = "′0123456789+-−=()abcdefghijklmnoprstuvwxyz"
SUP = dict(zip(PLAIN, "′⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ", strict=True))
SUB = dict(zip("0123456789+-−=()aehijklmnoprstuvx", "₀₁₂₃₄₅₆₇₈₉₊₋₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ", strict=True))


def _small(text: str, table: dict[str, str], mark: str) -> str:
    text = text.strip()
    if all(c in table for c in text):
        return "".join(table[c] for c in text)
    return f"{mark}{text}" if len(text) == 1 else f"{mark}({text})"


def _group(text: str) -> str:
    text = text.strip()
    return text if re.fullmatch(r"[\w,.]+", text) else f"({text})"


def _render(tag: str, parts: list[str]) -> str:
    """`parts` são os filhos, na ordem; em MathML a posição diz o papel de cada um."""
    kids = [p for p in parts if p.strip()]
    if tag == "sup":
        text = "".join(parts).strip()
        # Nota editorial, como "(português brasileiro)" ou "carece de fontes", não é expoente.
        return "" if not text or re.search(r"\s|\[|\?", text) else _small(text, SUP, "^")
    if tag == "sub":
        return _small("".join(parts), SUB, "_") if kids else ""
    if tag == "msup" and len(kids) == 2:
        return kids[0] + _small(kids[1], SUP, "^")
    if tag == "msub" and len(kids) == 2:
        return kids[0] + _small(kids[1], SUB, "_")
    if tag in ("msubsup", "munderover") and len(kids) == 3:
        return kids[0] + _small(kids[1], SUB, "_") + _small(kids[2], SUP, "^")
    if tag == "mfrac" and len(kids) == 2:
        return f"{_group(kids[0])}/{_group(kids[1])}"
    if tag == "msqrt":
        return "√" + _group("".join(parts))
    if tag == "mroot" and len(kids) == 2:
        index = "" if kids[1].strip() == "2" else _small(kids[1], SUP, "^")
        return f"{index}√{_group(kids[0])}"
    if tag == "mtable":
        return "; ".join(kids)
    if tag == "mtr":
        return " ".join(kids)
    text = "".join(parts)
    return f"{text}\n" if tag in ("p", "li", "div") else text


class _Converter(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack: list[tuple[str, list[str]]] = [("", [])]

    def handle_starttag(self, tag, attrs):
        if tag not in VOID:
            # Sem traço, o MathML usa mfrac só para empilhar.
            stacked = tag == "mfrac" and dict(attrs).get("linethickness") == "0"
            self.stack.append(("mtr" if stacked else tag, []))

    def handle_endtag(self, tag):
        if tag == "mfrac" and "mfrac" not in [t for t, _ in self.stack[-1:]]:
            tag = "mtr"
        if not any(open_tag == tag for open_tag, _ in self.stack):
            return
        while True:
            open_tag, parts = self.stack.pop()
            self.stack[-1][1].append("" if open_tag in SKIP else _render(open_tag, parts))
            if open_tag == tag:
                return

    def handle_data(self, data):
        self.stack[-1][1].append(data.replace("⏟", ""))


def html_to_text(html: str) -> str:
    converter = _Converter()
    converter.feed(html)
    converter.close()
    while len(converter.stack) > 1:
        converter.handle_endtag(converter.stack[-1][0])
    return "".join(converter.stack[0][1])
