"""Termo, Dueto e Quarteto: uma, duas ou quatro palavras de 5 letras com os mesmos palpites."""

import json
import random
from pathlib import Path

from app.answers import InvalidAnswer, normalize
from app.english import GUESSES as ENGLISH_GUESSES
from app.english import VOCABULARY
from app.models import Item

WORDS = json.loads(
    (Path(__file__).resolve().parent / "data" / "words.json").read_text(encoding="utf-8")
)
ANSWERS: list[str] = WORDS["answers"]  # da mais comum para a mais rara
GUESSES: dict[str, str] = WORDS["guesses"]  # sem acento -> com acento
GAMES = {"termo": (1, 0), "dueto": (2, 100), "quarteto": (4, 200)}  # palavras, bônus de rating
TRIES = {1: 6, 2: 7, 4: 9}


def color(answer: str, guess: str) -> list[str]:
    """Letra repetida só recebe cor enquanto houver ocorrência dela na resposta."""
    result = ["absent"] * len(guess)
    left = list(answer)
    for i, letter in enumerate(guess):
        if answer[i] == letter:
            result[i] = "correct"
            left.remove(letter)
    for i, letter in enumerate(guess):
        if result[i] == "absent" and letter in left:
            result[i] = "present"
            left.remove(letter)
    return result


def check_guess(answer: dict, guess: str) -> dict:
    key = normalize(guess)
    accepted = GUESSES if answer.get("lang") != "en" else ENGLISH_GUESSES
    if key not in accepted:
        raise InvalidAnswer("Essa palavra não é aceita.")
    return {
        "word": accepted[key],
        "boards": [color(normalize(word), key) for word in answer["values"]],
    }


def grade_guesses(answer: dict, given: str | list[str]) -> float:
    """Tudo certo: de 1 (sem desperdício) a 0,5 (última tentativa). Senão, até 0,4 pelo achado."""
    if not isinstance(given, list):
        raise InvalidAnswer
    guesses = [normalize(check_guess(answer, guess)["word"]) for guess in given]
    wanted = {normalize(word) for word in answer["values"]}
    tries = TRIES[len(wanted)]
    solved = wanted <= set(guesses)
    if len(guesses) > tries or wanted <= set(guesses[:-1]) or not (solved or len(guesses) == tries):
        raise InvalidAnswer("A partida ainda não terminou.")
    if not solved:
        return 0.4 * len(wanted & set(guesses)) / len(wanted)
    return 1 - 0.5 * (len(guesses) - len(wanted)) / (tries - len(wanted))


def build_items() -> list[Item]:
    items = []
    for game, (size, bonus) in GAMES.items():
        # Junta palavras de frequência parecida; a semente fixa mantém os mesmos grupos.
        order = list(range(len(ANSWERS)))
        if size > 1:
            rng = random.Random(game)
            order.sort(key=lambda i: i + rng.uniform(0, 60))
        for start in range(0, len(order) - size + 1, size):
            group = order[start : start + size]
            values = [ANSWERS[i] for i in group]
            items.append(
                Item(
                    game_type=game,
                    subject="portugues",
                    payload={"words": size, "tries": TRIES[size]},
                    answer={
                        "key": f"{game}:{'-'.join(values)}",
                        "values": values,
                        "display": ", ".join(values),
                    },
                    rating=900 + 800 * sum(group) / size / len(ANSWERS) + bonus,
                    source="fserb/pt-br",
                    license="MIT",
                    lang="pt-BR",
                )
            )
    return items + _english()


def _english() -> list[Item]:
    words = [v for v in VOCABULARY if len(v["en"]) == 5]
    return [
        Item(
            game_type="termo_en",
            subject="ingles",
            payload={"words": 1, "tries": TRIES[1]},
            answer={"key": f"termo_en:{v['en']}", "values": [v["en"]], "display": v["en"], "lang": "en"},
            explanation=f"{v['en']}: {', '.join(v['pt'])}.",
            rating=900 + 600 * i / len(words) + 60 * (5 - len(set(v["en"]))),
            source="FrequencyWords e FreeDict",
            license="CC-BY-SA-4.0 e GPL-2.0-or-later",
            lang="en",
        )
        for i, v in enumerate(words)
    ]
