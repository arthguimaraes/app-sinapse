"""Perfil: XP, sequência, conquistas e gráficos, tudo calculado a partir das tentativas."""

from collections import defaultdict
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.engine import PASS_SCORE, expected_score
from app.geography import COUNTRIES
from app.models import Attempt, Daily, GameSession, Item, PlayerRating, ReviewState, now

WEAK_DAYS = 28
WEAK_MIN = 5  # com menos respostas, a taxa de acerto não diz nada
LEVEL_XP = 100  # o nível n pede 100 · n² de XP
MAX_ATTEMPT_MS = 5 * 60_000  # pergunta esquecida aberta não conta como estudo
ISLANDS = {code for code, country in COUNTRIES.items() if not country["borders"]}


def local_day(moment: datetime) -> date:
    """O SQLite devolve a hora em UTC sem o fuso; o dia do jogador é o do relógio dele."""
    return moment.replace(tzinfo=UTC).astimezone().date()


def xp(score: float, changed: bool, seen: bool, expected: float) -> int:
    """Revisão vale o dobro; item fácil rende pouco; retomada logo após o erro, nada."""
    if not changed or score < PASS_SCORE:
        return 0
    if expected > 0.9:
        return 2
    return round(10 * score) * (2 if seen else 1)


def streak(days: set[date], today: date) -> int:
    """Dias praticados em sequência. Um dia de descanso por semana não quebra; hoje pode faltar."""
    count, day = 0, today if today in days else today - timedelta(days=1)
    rested: set[tuple[int, int]] = set()
    while True:
        if day in days:
            count += 1
        else:
            week = day.isocalendar()[:2]
            if week in rested or day - timedelta(days=1) not in days:
                return count
            rested.add(week)
        day -= timedelta(days=1)


# shortcut: relê todas as tentativas a cada abertura do perfil. Trocar por totais gravados se
# passar de umas 100 mil respostas.
def _rows(db: Session, player_id: int):
    return db.execute(
        select(
            Attempt.item_id, Attempt.session_id, Attempt.score, Attempt.time_ms, Attempt.created_at,
            Attempt.rating_before, Attempt.rating_after, Item.subject, Item.game_type,
            Item.rating, Item.payload["prompt"].as_string().label("prompt"),
            Item.answer["key"].as_string().label("key"),
        )
        .join(Item, Item.id == Attempt.item_id)
        # Sem sessão só há o teste de conexão da Fase 0, que não é de nenhuma matéria.
        .where(Attempt.player_id == player_id, Attempt.session_id.is_not(None))
        .order_by(Attempt.id)
    ).all()  # fmt: skip


def summary(db: Session, player_id: int) -> dict:
    """Painel Hoje: o que aparece na tela inicial."""
    rows = _rows(db, player_id)
    today = now().astimezone().date()
    total, seen, minutes = 0, set(), 0
    for row in rows:
        total += _xp(row, seen)
        if local_day(row.created_at) == today:
            minutes += min(row.time_ms, MAX_ATTEMPT_MS) / 60_000
    level = int((total / LEVEL_XP) ** 0.5)
    due = db.scalar(
        select(func.count())
        .select_from(ReviewState)
        .join(Item, Item.id == ReviewState.item_id)
        .where(
            ReviewState.player_id == player_id,
            ReviewState.due_at <= now(),
            Item.active,
            Item.game_type != "relogio",  # suas contas não voltam em revisões
        )
    )
    return {
        "xp": total,
        "level": level,
        "next_level_xp": LEVEL_XP * (level + 1) ** 2,
        "streak": streak({local_day(row.created_at) for row in rows}, today),
        "minutes_today": round(minutes),
        "due": due,
        "daily": _daily(db, player_id, today),
    }


def _xp(row, seen: set[int]) -> int:
    gained = xp(
        row.score,
        row.rating_before != row.rating_after,
        row.item_id in seen,
        expected_score(row.rating_before, row.rating),
    )
    seen.add(row.item_id)
    return gained


def _daily(db: Session, player_id: int, today: date) -> dict | None:
    daily = db.get(Daily, (player_id, today))
    if daily is None:
        return None
    scores = db.scalars(select(Attempt.score).where(Attempt.session_id == daily.session_id)).all()
    return {
        "total": len(daily.item_ids),
        "done": len(scores),
        "hits": sum(score >= PASS_SCORE for score in scores),
    }


def details(db: Session, player_id: int) -> dict:
    rows = _rows(db, player_id)
    today = now().astimezone().date()
    recent = today - timedelta(days=WEAK_DAYS)
    curve: dict[str, dict[str, float]] = defaultdict(dict)
    calendar: dict[str, int] = defaultdict(int)
    by_game: dict[str, list[bool]] = defaultdict(list)
    misses: dict[int, list] = {}
    sessions: dict[int, dict] = {}
    for row in rows:
        day = local_day(row.created_at)
        hit = row.score >= PASS_SCORE
        curve[row.subject][day.isoformat()] = round(row.rating_after)
        calendar[day.isoformat()] += 1
        if day > recent:
            by_game[row.game_type].append(hit)
        if not hit and row.prompt and row.game_type != "relogio":
            misses.setdefault(row.item_id, [row.prompt, 0])[1] += 1
        played = sessions.setdefault(
            row.session_id,
            {"date": day.isoformat(), "answers": 0, "hits": 0, "change": 0.0, "subjects": []},
        )
        played["answers"] += 1
        played["hits"] += hit
        played["change"] += row.rating_after - row.rating_before
        if row.subject not in played["subjects"]:
            played["subjects"].append(row.subject)
    last = sorted(sessions, reverse=True)[:10]
    modes = dict(
        db.execute(select(GameSession.id, GameSession.mode).where(GameSession.id.in_(last))).all()
    )
    weak = [
        {"game_type": game, "accuracy": sum(hits) / len(hits), "answers": len(hits)}
        for game, hits in by_game.items()
        if len(hits) >= WEAK_MIN and sum(hits) / len(hits) < 0.7
    ]
    return {
        "curve": {
            subject: [{"date": d, "rating": r} for d, r in points.items()]
            for subject, points in curve.items()
        },
        "calendar": calendar,
        "weak": sorted(weak, key=lambda w: w["accuracy"])[:3],
        "misses": [
            {"prompt": prompt, "times": times}
            for prompt, times in sorted(misses.values(), key=lambda m: -m[1])[:5]
        ],
        "history": [
            {**sessions[i], "change": round(sessions[i]["change"]), "mode": modes.get(i)} for i in last
        ],
        "achievements": _achievements(db, player_id, rows, today),
    }


def _achievements(db: Session, player_id: int, rows, today: date) -> list[dict]:
    hits = [row for row in rows if row.score >= PASS_SCORE]
    days = {local_day(row.created_at) for row in rows}
    seen, review_days = set(), set()
    for row in rows:
        if row.item_id in seen and row.rating_before != row.rating_after:
            review_days.add(local_day(row.created_at))
        seen.add(row.item_id)
    islands = {(row.key or "").rpartition(":")[2] for row in hits if row.subject == "geografia"}
    ratings = db.scalars(select(PlayerRating.rating).where(PlayerRating.player_id == player_id))
    strong = select(func.count()).where(ReviewState.player_id == player_id, ReviewState.box >= 4)
    goals = [
        ("respostas", "100 respostas", len(rows), 100),
        ("sequencia", "Sequência de 7 dias", streak(days, today), 7),
        ("revisao", "30 dias com revisão", len(review_days), 30),
        ("ilhas", "10 países de ilhas acertados", len(islands & ISLANDS), 10),
        ("memoria", "50 itens na memória longa (caixa 4 ou 5)", db.scalar(strong), 50),
        ("materias", "Todas as matérias praticadas", len({row.subject for row in rows}), 8),
        ("rating", "Rating 1300 em alguma matéria", round(max(ratings, default=0)), 1300),
    ]
    return [
        {"id": id, "name": name, "value": min(value, goal), "goal": goal, "done": value >= goal}
        for id, name, value, goal in goals
    ]
