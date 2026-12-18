"""Registro dos jogos: matéria, correção, gerador e pistas, quando houver."""

from collections.abc import Callable
from functools import partial
from typing import NamedTuple

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app import (
    chemistry,
    clock,
    compare,
    computing,
    connections,
    english,
    geography,
    history,
    math_quiz,
    nerdle,
    quiz,
    science,
    words,
    world_map,
)
from app.answers import InvalidAnswer
from app.models import Attempt, Item


class Game(NamedTuple):
    subject: str
    grade: Callable[[dict, str | list[str]], float]  # nota de 0 a 1
    generate: Callable[[float], Item] | None = None  # sem gerador: os itens já estão no banco
    check: Callable[[dict, str], dict] | None = None  # pistas de um palpite
    mixed: bool = True  # entra na sessão mista


def _typed(grade: Callable[[dict, str], float]):
    def checked(answer: dict, given: str | list[str]) -> float:
        if not isinstance(given, str):
            raise InvalidAnswer
        return float(grade(answer, given))

    return checked


def _guesses(subject: str, module, mixed=True) -> Game:
    return Game(subject, module.grade_guesses, check=module.check_guess, mixed=mixed)


def _compare(game: str, subject: str) -> Game:
    return Game(subject, _typed(geography.grade_quiz), partial(compare.generate, game, subject))


GAMES = {
    "quiz_matematica": Game("matematica", _typed(math_quiz.grade), math_quiz.generate),
    # Partida de 60 segundos: não se mistura com os outros jogos.
    "relogio": Game("matematica", _typed(math_quiz.grade), clock.generate, mixed=False),
    "clique_no_mapa": Game("geografia", _typed(world_map.grade)),
    "quiz_geografia": Game("geografia", _typed(geography.grade_quiz)),
    "flagle": _guesses("geografia", geography),
    "contorno": _guesses("geografia", geography),
    "globo": _guesses("geografia", geography),
    "quiz_quimica": Game("quimica", _typed(chemistry.grade)),
    "elementle": _guesses("quimica", chemistry),
    "nerdle": _guesses("matematica", nerdle),
    "fronteiras": Game("geografia", geography.grade_route),
    "maior_menor_paises": _compare("maior_menor_paises", "geografia"),
    "maior_menor_elementos": _compare("maior_menor_elementos", "quimica"),
    "quiz_historia": Game("historia", _typed(geography.grade_quiz)),
    "linha_do_tempo": Game("historia", history.grade_order),
    "que_seculo": Game("historia", history.grade_scale),
    "quem_veio_antes": Game("historia", _typed(geography.grade_quiz)),
    "quiz_ciencias": Game("ciencias", _typed(quiz.grade)),
    "astrodle": _guesses("ciencias", science),
    "classifique": Game("ciencias", science.grade_ranks),
    "maior_menor_astros": _compare("maior_menor_astros", "ciencias"),
    "termo_en": _guesses("ingles", words),
    "vocabulario": Game("ingles", _typed(quiz.grade)),
    "tempos_verbais": Game("ingles", _typed(english.grade), english.generate),
    "bits": Game("computacao", _typed(computing.grade_bits), computing.generate_bits),
    "porta_logica": Game("computacao", computing.grade_circuit),
    "resultado": Game("computacao", _typed(quiz.grade), computing.generate_snippet),
    "quiz_computacao": Game("computacao", _typed(quiz.grade)),
    # shortcut: as partidas são de várias matérias, mas a dificuldade segue o rating de geografia.
    "conexoes": _guesses("geografia", connections, mixed=False),
    "termo": _guesses("portugues", words),
    # Partidas longas: só quando o jogador escolhe.
    "dueto": _guesses("portugues", words, mixed=False),
    "quarteto": _guesses("portugues", words, mixed=False),
}


def sync(db: Session) -> None:
    """Insere os itens que ainda não existem. Não mexe nos que já têm rating ajustado."""
    # Perguntas geradas antes dos cartões não têm tema: descarta as que ninguém respondeu.
    db.execute(
        delete(Item).where(
            Item.game_type == "quiz_matematica",
            Item.answer["topic"].as_string().is_(None),
            Item.id.not_in(select(Attempt.item_id)),
        )
    )
    existing = set(db.scalars(select(Item.answer["key"].as_string())))
    for module in (geography, chemistry, words, nerdle, history, world_map, science, english, computing, connections):
        db.add_all(i for i in module.build_items() if i.answer["key"] not in existing)
    db.commit()
