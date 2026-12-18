from contextlib import asynccontextmanager
from typing import Annotated, Any, Literal

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import chemistry, engine, geography, learn, science, stats, trivia, world_map
from app.answers import InvalidAnswer
from app.db import engine as db_engine
from app.db import get_db, prepare_database
from app.games import GAMES, sync
from app.models import Attempt, GameSession, Item, Player, PlayerRating, ReviewState, now

PLAYER_ID = 1  # shortcut: um único jogador local, trocar quando houver login


@asynccontextmanager
async def lifespan(_app):
    prepare_database()
    with Session(db_engine) as db:
        sync(db)
    yield


app = FastAPI(title="Sinapse", lifespan=lifespan)
# Sem isto, um site aberto no navegador alcançaria a API local por DNS rebinding.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["127.0.0.1"])

Db = Annotated[Session, Depends(get_db)]


class RatingOut(BaseModel):
    subject: str
    rating: float
    answers_count: int


class ProfileOut(BaseModel):
    name: str
    avatar: str | None
    daily_goal_min: int
    ratings: list[RatingOut]
    xp: int
    level: int
    next_level_xp: int
    streak: int
    minutes_today: int
    due: int
    daily: dict[str, int] | None


class ProfileIn(BaseModel):
    name: str = Field(min_length=1, max_length=40, pattern=r"\S")
    avatar: str | None = Field(max_length=8)
    daily_goal_min: int = Field(ge=5, le=240)


Text = Annotated[str, Field(min_length=1, max_length=100)]


class SessionIn(BaseModel):
    """Um jogo, uma matéria, o desafio do dia ou, sem nada disso, a sessão mista."""

    game_type: Literal[*GAMES] | None = None
    subject: Literal[*{game.subject for game in GAMES.values()}] | None = None
    daily: bool = False


class SessionOut(BaseModel):
    id: int


class ItemOut(BaseModel):
    """Sem a resposta correta: ela só sai depois da tentativa."""

    id: int
    game_type: str
    subject: str
    rating: float
    payload: Any


class AttemptIn(BaseModel):
    item_id: int
    session_id: int
    time_ms: int = Field(ge=0)
    answer_given: Text | Annotated[list[Text], Field(min_length=1, max_length=9)] | None  # None: desistiu
    confidence: Literal["chuto", "acho", "certeza"] | None = None


class GuessIn(BaseModel):
    guess: Text


class AttemptOut(BaseModel):
    id: int
    score: float
    correct_answer: str
    explanation: str | None
    rating_before: float
    rating_after: float
    learn: bool  # há cartão do Aprender conteúdo


class CardOut(BaseModel):
    title: str
    facts: list[tuple[str, str]]
    summary: str | None
    meanings: list[str] | None
    url: str
    source: str
    rewritten: bool
    shape: str | None
    element: int | None


class LearnOut(BaseModel):
    cards: list[CardOut]
    practice: bool


def get_session(session_id: int, db: Session) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None or session.player_id != PLAYER_ID:
        raise HTTPException(404, "Sessão não encontrada")
    return session


def get_item(item_id: int, db: Session) -> Item:
    item = db.get(Item, item_id)
    if item is None or not item.active:
        raise HTTPException(404, "Item não encontrado")
    return item


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/profile", response_model=ProfileOut)
def profile(db: Db):
    player = db.get_one(Player, PLAYER_ID)
    ratings = db.scalars(select(PlayerRating).where(PlayerRating.player_id == PLAYER_ID))
    return ProfileOut(
        name=player.name,
        avatar=player.avatar,
        daily_goal_min=player.daily_goal_min,
        ratings=[RatingOut.model_validate(r, from_attributes=True) for r in ratings],
        **stats.summary(db, PLAYER_ID),
    )


@app.put("/profile", status_code=204)
def edit_profile(body: ProfileIn, db: Db):
    player = db.get_one(Player, PLAYER_ID)
    player.name = body.name.strip()
    player.avatar = body.avatar
    player.daily_goal_min = body.daily_goal_min
    db.commit()


@app.get("/profile/stats", response_model=dict)
def profile_stats(db: Db):
    return stats.details(db, PLAYER_ID)


@app.post("/sessions", status_code=201, response_model=SessionOut)
def create_session(body: SessionIn, db: Db):
    if body.daily:
        return engine.start_daily(db, PLAYER_ID, now().astimezone().date())
    session = GameSession(
        player_id=PLAYER_ID,
        mode="jogo" if body.game_type else "materia" if body.subject else "misto",
        game_type=body.game_type,
        subject=body.subject,
    )
    db.add(session)
    db.commit()
    return session


@app.get("/sessions/{session_id}/next", response_model=ItemOut | None)
def get_next_item(session_id: int, db: Db, like: int | None = None):
    """Com `like`, outra pergunta do mesmo tema desse item."""
    session = get_session(session_id, db)
    if like is None:
        return engine.next_item(db, session)
    item = engine.practice_item(db, PLAYER_ID, get_item(like, db))
    if item is None:
        raise HTTPException(404, "Item sem tema para praticar")
    return item


@app.get("/curiosities", response_model=list[dict])
def curiosities():
    """A curiosidade de hoje e as dos 6 dias anteriores."""
    return trivia.recent(stats.local_day(now()))


@app.get("/countries", response_model=list[str])
def countries():
    return geography.NAMES


@app.get("/map", response_model=list[dict])
def map_shapes():
    return world_map.shapes()


@app.get("/bodies", response_model=list[str])
def bodies():
    return science.BODY_NAMES


@app.get("/elements", response_model=list[str])
def elements():
    return chemistry.NAMES


@app.get("/items/{item_id}/image")
def image(item_id: int, db: Db):
    """Servida pelo id do item: o nome do arquivo entregaria a resposta."""
    path = geography.image_path(get_item(item_id, db).answer)
    if path is None:
        raise HTTPException(404, "Item sem imagem")
    return FileResponse(path, media_type="image/svg+xml")


@app.get("/countries/{code}/shape")
def country_shape(code: str):
    path = geography.shape_path(code)
    if code not in geography.COUNTRIES or not path.exists():
        raise HTTPException(404, "País sem contorno")
    return FileResponse(path, media_type="image/svg+xml")


@app.get("/countries/{code}/flag")
def country_flag(code: str):
    if code not in geography.COUNTRIES:
        raise HTTPException(404, "País sem bandeira")
    return FileResponse(geography.image_path({"flag": code}), media_type="image/svg+xml")


@app.get("/items/{item_id}/learn", response_model=LearnOut)
def learn_item(item_id: int, db: Db):
    """Só depois da tentativa: o cartão entrega a resposta."""
    item = get_item(item_id, db)
    answered = select(Attempt.id).where(
        Attempt.item_id == item_id, Attempt.player_id == PLAYER_ID
    )
    cards = learn.cards(item)
    if not cards or db.scalar(answered.limit(1)) is None:
        raise HTTPException(404, "Item sem cartão")
    return LearnOut(cards=cards, practice=learn.can_practice(item))


@app.post("/items/{item_id}/report", status_code=204)
def report(item_id: int, db: Db):
    """Pergunta errada ou mal traduzida: sai de circulação."""
    get_item(item_id, db).active = False
    db.commit()


@app.post("/items/{item_id}/guess", response_model=dict)
def guess(item_id: int, body: GuessIn, db: Db):
    """Confere um palpite e dá as pistas. A nota só sai em POST /attempts, com todos os palpites."""
    item = get_item(item_id, db)
    check = GAMES[item.game_type].check
    if check is None:
        raise HTTPException(404, "Item sem palpites")
    try:
        return check(item.answer, body.guess)
    except InvalidAnswer as error:
        raise HTTPException(400, str(error)) from None


@app.post("/attempts", status_code=201, response_model=AttemptOut)
def create_attempt(body: AttemptIn, db: Db):
    session = get_session(body.session_id, db)
    item = get_item(body.item_id, db)
    try:
        gave_up = body.answer_given is None
        score = 0.0 if gave_up else GAMES[item.game_type].grade(item.answer, body.answer_given)
    except InvalidAnswer as error:
        raise HTTPException(400, str(error)) from None

    rating = db.get_one(PlayerRating, (PLAYER_ID, item.subject))
    before = rating.rating
    # Retomada logo após o feedback só é registrada: mediria memória recente, não domínio.
    # Se a revisão já venceu (sessão aberta de um dia para o outro), vale como revisão normal.
    due = db.scalar(
        select(ReviewState.due_at <= now()).where(
            ReviewState.player_id == PLAYER_ID, ReviewState.item_id == item.id
        )
    )
    if due or item.id not in [item_id for item_id, _ in engine.session_history(db, session)]:
        engine.apply_result(db, item, rating, score)
    attempt = Attempt(
        **body.model_dump(),
        player_id=PLAYER_ID,
        score=score,
        rating_before=before,
        rating_after=rating.rating,
    )
    db.add(attempt)
    db.commit()
    return AttemptOut(
        id=attempt.id,
        score=score,
        correct_answer=item.answer["display"],
        explanation=item.explanation,
        rating_before=before,
        rating_after=rating.rating,
        learn=bool(learn.cards(item)),
    )
