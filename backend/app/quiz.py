"""Montagem e correção comuns aos quizzes de ciências, inglês e computação."""

import math
import random
import re

from app.answers import InvalidAnswer, normalize
from app.models import Item

NUMBER = re.compile(r"([-+]?\d+(?:\.\d+)?)\s*[a-zA-ZµΩ°%/²³·]*")


def build(game, subject, key, rating, prompt, display, why, *, source, license=None,
          values=None, options=None, form="Digite a resposta.", payload=None, **answer) -> Item:  # fmt: skip
    """`options` são as alternativas erradas; sem elas, a resposta é digitada."""
    payload = {"prompt": prompt, **(payload or {})}
    if options:
        # Semente fixa: as alternativas de um item são sempre as mesmas.
        payload["options"] = random.Random(key).sample([display, *options], len(options) + 1)
    elif len(payload) == 1 or "code" in payload or "line" in payload:
        payload["format"] = form
    return Item(
        game_type=game,
        subject=subject,
        payload=payload,
        answer={"key": key, "values": values or [display], "display": display, **answer},
        explanation=why,
        rating=rating,
        source=source,
        license=license,
        lang="pt-BR",
    )


def grade(answer: dict, given: str) -> bool:
    """Com `tolerance`, número; com `exact`, só ignora espaços; senão, ignora acento e caixa."""
    if "tolerance" in answer:
        match = NUMBER.fullmatch(given.strip().replace("−", "-").replace(",", "."))
        if match is None:
            raise InvalidAnswer
        wanted = float(answer["values"][0])
        return math.isclose(float(match[1]), wanted, rel_tol=answer["tolerance"], abs_tol=1e-9)
    if answer.get("exact"):
        return " ".join(given.split()) in answer["values"]
    return normalize(given) in map(normalize, answer["values"])


def decimal(value: float, digits: int = 3) -> str:
    """Até `digits` algarismos significativos, sem notação científica: 1234,5 → 1.230."""
    if value == 0:
        return "0"
    places = digits - 1 - math.floor(math.log10(abs(value)))
    text = f"{round(value, places):,.{max(places, 0)}f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    return text.translate(str.maketrans(",.", ".,"))
