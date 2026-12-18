from datetime import UTC, date, datetime
from typing import Any

from sqlalchemy import JSON, CheckConstraint, ForeignKey
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def now():
    return datetime.now(UTC)


class Base(DeclarativeBase):
    type_annotation_map = {Any: JSON}


class Player(Base):
    __tablename__ = "player"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str]
    avatar: Mapped[str | None]
    daily_goal_min: Mapped[int]
    created_at: Mapped[datetime] = mapped_column(default=now)


class PlayerRating(Base):
    __tablename__ = "player_rating"

    player_id: Mapped[int] = mapped_column(ForeignKey("player.id"), primary_key=True)
    subject: Mapped[str] = mapped_column(primary_key=True)
    rating: Mapped[float]
    answers_count: Mapped[int] = mapped_column(default=0)
    updated_at: Mapped[datetime] = mapped_column(default=now, onupdate=now)


class Item(Base):
    __tablename__ = "item"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_type: Mapped[str]
    subject: Mapped[str] = mapped_column(index=True)
    payload: Mapped[Any]
    answer: Mapped[Any]
    explanation: Mapped[str | None]
    rating: Mapped[float]
    answers_count: Mapped[int] = mapped_column(default=0)
    source: Mapped[str]
    license: Mapped[str | None]
    lang: Mapped[str]
    machine_translated: Mapped[bool] = mapped_column(default=False)
    active: Mapped[bool] = mapped_column(default=True)
    fetched_at: Mapped[datetime] = mapped_column(default=now)


class GameSession(Base):
    __tablename__ = "session"

    id: Mapped[int] = mapped_column(primary_key=True)
    player_id: Mapped[int] = mapped_column(ForeignKey("player.id"))
    mode: Mapped[str]
    game_type: Mapped[str | None]  # jogo fixado pelo jogador; vazio nos outros modos
    subject: Mapped[str | None]  # matéria fixada, no treino
    started_at: Mapped[datetime] = mapped_column(default=now)
    ended_at: Mapped[datetime | None]


class Daily(Base):
    """Desafio do dia: as perguntas ficam gravadas, para serem as mesmas na data toda."""

    __tablename__ = "daily"

    player_id: Mapped[int] = mapped_column(ForeignKey("player.id"), primary_key=True)
    day: Mapped[date] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("session.id"))
    item_ids: Mapped[Any]


class Attempt(Base):
    __tablename__ = "attempt"
    __table_args__ = (CheckConstraint("score BETWEEN 0 AND 1", name="ck_attempt_score"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    player_id: Mapped[int] = mapped_column(ForeignKey("player.id"), index=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("item.id"), index=True)
    session_id: Mapped[int | None] = mapped_column(ForeignKey("session.id"))
    score: Mapped[float]
    time_ms: Mapped[int]
    answer_given: Mapped[Any]
    confidence: Mapped[str | None]
    rating_before: Mapped[float]
    rating_after: Mapped[float]
    created_at: Mapped[datetime] = mapped_column(default=now)


class ReviewState(Base):
    __tablename__ = "review_state"
    __table_args__ = (CheckConstraint("box BETWEEN 1 AND 5", name="ck_review_state_box"),)

    player_id: Mapped[int] = mapped_column(ForeignKey("player.id"), primary_key=True)
    item_id: Mapped[int] = mapped_column(ForeignKey("item.id"), primary_key=True)
    box: Mapped[int]
    due_at: Mapped[datetime] = mapped_column(index=True)
    last_result: Mapped[float]
