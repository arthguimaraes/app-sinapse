"""Motor adaptativo: Elo, caixas de Leitner e escolha do próximo item."""

import math
import random
from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import clock, learn, math_quiz
from app.games import GAMES
from app.models import Attempt, Daily, GameSession, Item, PlayerRating, ReviewState, now

K_ITEM = 8
TARGET = 0.70
TARGET_EASIER = 0.80
TARGET_HARDER = 0.60
BOX_DAYS = (1, 3, 7, 16, 35)
RETRY_GAP = 3
PASS_SCORE = 0.5  # jogos com tentativas dão nota parcial
REVIEW_SHARE = 0.30
CHALLENGE_SHARE = 0.15


def expected_score(player: float, item: float) -> float:
    return 1 / (1 + 10 ** ((item - player) / 400))


def k_player(answers_count: int) -> int:
    if answers_count < 30:
        return 40
    return 24 if answers_count < 100 else 16


def target_rating(player: float, target: float) -> float:
    """Rating de item em que o jogador acerta com probabilidade `target`."""
    return player - 400 * math.log10(target / (1 - target))


def next_box(box: int, correct: bool) -> int:
    """Item novo entra com box 0."""
    return min(box + 1, 5) if correct else max(box - 2, 1)


def current_target(results: list[bool]) -> float:
    recent = results[-5:]
    if len(recent) == 5 and all(recent):
        return TARGET_HARDER
    if any(not any(recent[i : i + 3]) for i in range(len(recent) - 2)):
        return TARGET_EASIER
    return TARGET


def retry_item_id(history: list[tuple[int, bool]]) -> int | None:
    """Item errado na sessão volta depois de pelo menos RETRY_GAP outras perguntas."""
    last = {item_id: (i, correct) for i, (item_id, correct) in enumerate(history)}
    waiting = [
        (i, item_id)
        for item_id, (i, correct) in last.items()
        if not correct and len(history) - 1 - i >= RETRY_GAP
    ]
    return min(waiting)[1] if waiting else None


def session_history(db: Session, session: GameSession) -> list[tuple[int, bool]]:
    rows = db.execute(
        select(Attempt.item_id, Attempt.score)
        .where(Attempt.session_id == session.id)
        .order_by(Attempt.id)
    )
    return [(item_id, score >= PASS_SCORE) for item_id, score in rows]


def _mixed_games(subject: str | None = None) -> list[str]:
    return [g for g in GAMES if GAMES[g].mixed and subject in (None, GAMES[g].subject)]


def start_daily(db: Session, player_id: int, today: date) -> GameSession:
    """Uma pergunta de cada matéria. Reabrir no mesmo dia continua de onde parou."""
    if daily := db.get(Daily, (player_id, today)):
        return db.get_one(GameSession, daily.session_id)
    items = []
    for rating in db.scalars(select(PlayerRating).where(PlayerRating.player_id == player_id)):
        game = random.choice(_mixed_games(rating.subject))
        items.append(_new_item(db, player_id, game, target_rating(rating.rating, TARGET)))
    session = GameSession(player_id=player_id, mode="diario")
    db.add(session)
    db.flush()
    random.shuffle(items)
    daily = Daily(player_id=player_id, day=today, session_id=session.id, item_ids=[i.id for i in items])
    db.add(daily)
    db.commit()
    return session


def _next_daily(db: Session, session: GameSession, done: set[int]) -> Item | None:
    daily = db.scalars(select(Daily).where(Daily.session_id == session.id)).one()
    left = [item_id for item_id in daily.item_ids if item_id not in done]
    return db.get_one(Item, left[0]) if left else None


def next_item(db: Session, session: GameSession) -> Item | None:
    """Só o desafio do dia acaba: aí não há próximo item."""
    history = session_history(db, session)
    if session.game_type == "relogio":
        hits = sum(correct for _, correct in history)
        wanted = clock.START_RATING + clock.STEP * hits
        return _new_item(db, session.player_id, "relogio", wanted)
    if session.mode == "diario":
        return _next_daily(db, session, {item_id for item_id, _ in history})
    if (retry_id := retry_item_id(history)) and (retry := db.get_one(Item, retry_id)).active:
        return retry

    games = [session.game_type] if session.game_type else _mixed_games(session.subject)
    roll = random.random()
    if roll < REVIEW_SHARE:
        due = _next_review(db, session.player_id, games, Item.active, ReviewState.due_at <= now())
        if due:
            return due

    game = _pick_game(games, db.get_one(Item, history[-1][0]).subject if history else None)
    player = db.get_one(PlayerRating, (session.player_id, GAMES[game].subject)).rating
    if roll >= 1 - CHALLENGE_SHARE:
        wanted = player + random.uniform(150, 250)
    else:
        target = current_target([correct for _, correct in history])
        wanted = target_rating(player, target) + random.uniform(-75, 75)
    return _new_item(db, session.player_id, game, wanted)


def _pick_game(games: list[str], last_subject: str | None) -> str:
    """Alterna as matérias e sorteia um jogo da matéria escolhida."""
    subjects = {GAMES[game].subject for game in games}
    if len(subjects) > 1:
        subjects.discard(last_subject)
    subject = random.choice(sorted(subjects))
    return random.choice([game for game in games if GAMES[game].subject == subject])


def _next_review(db: Session, player_id: int, games: list[str], *where) -> Item | None:
    return db.scalar(
        select(Item)
        .join(ReviewState, ReviewState.item_id == Item.id)
        .where(ReviewState.player_id == player_id, Item.game_type.in_(games), *where)
        .order_by(ReviewState.box, ReviewState.due_at)
        .limit(1)
    )


def _new_item(db: Session, player_id: int, game: str, wanted: float) -> Item:
    unseen = select(Item).where(
        Item.game_type == game,
        Item.active,
        ~select(Attempt.id)
        .where(Attempt.item_id == Item.id, Attempt.player_id == player_id)
        .exists(),
    )
    generate = GAMES[game].generate
    if generate is None:
        closest = db.scalars(unseen.order_by(func.abs(Item.rating - wanted)).limit(10)).all()
        # Todos já vistos: adianta a revisão mais próxima.
        return (
            random.choice(closest)
            if closest
            else _next_review(db, player_id, [game], Item.active)
        )

    for _ in range(50):
        item = generate(wanted)
        # Reaproveita pergunta gerada e não respondida, para pedir de novo não encher o banco.
        if waiting := db.scalar(unseen.where(Item.rating == item.rating).limit(1)):
            return waiting
        if (same := _same_prompt(db, item)) is None:
            return _save(db, item)
    return same  # perguntas do nível esgotadas: repete uma já vista


def _same_prompt(db: Session, item: Item) -> Item | None:
    return db.scalar(
        select(Item).where(
            Item.game_type == item.game_type,
            Item.payload["prompt"].as_string() == item.payload["prompt"],
        )
    )


def _save(db: Session, item: Item) -> Item:
    db.add(item)
    db.commit()
    return item


def practice_item(db: Session, player_id: int, item: Item) -> Item | None:
    """Outra pergunta do mesmo tema, de preferência uma que o jogador ainda não viu."""
    if topic := item.answer.get("topic"):
        for _ in range(50):
            new = math_quiz.generate(0, topic)
            if (same := _same_prompt(db, new)) is None:
                return _save(db, new)
        return same

    key = Item.answer["key"].as_string()
    if prefix := learn.practice_prefix(item):
        related = key.startswith(prefix)
    elif keys := learn.practice_keys(item):
        related = key.in_(keys)
    else:
        return None
    seen = (
        select(Attempt.id)
        .where(Attempt.item_id == Item.id, Attempt.player_id == player_id)
        .exists()
    )
    return db.scalar(
        select(Item)
        .where(related, Item.active, Item.id != item.id)
        .order_by(seen, func.random())
        .limit(1)
    )


def apply_result(db: Session, item: Item, rating: PlayerRating, score: float) -> None:
    """Atualiza os ratings e a caixa de revisão. Quem chama faz o commit."""
    delta = score - expected_score(rating.rating, item.rating)
    rating.rating += k_player(rating.answers_count) * delta
    rating.answers_count += 1
    item.rating -= K_ITEM * delta
    item.answers_count += 1

    review = db.get(ReviewState, (rating.player_id, item.id))
    if review is None:
        review = ReviewState(player_id=rating.player_id, item_id=item.id, box=0)
        db.add(review)
    review.box = next_box(review.box, score >= PASS_SCORE)
    review.due_at = now() + timedelta(days=BOX_DAYS[review.box - 1])
    review.last_result = score
