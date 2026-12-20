"""SQLAlchemy ORM models for PitchIQ players and teams."""
from __future__ import annotations

from sqlalchemy import Boolean, Float, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from backend.database import Base


class Player(Base):
    __tablename__ = "players"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    firstname: Mapped[str] = mapped_column(String(120), default="")
    lastname: Mapped[str] = mapped_column(String(120), default="")
    fullname: Mapped[str] = mapped_column(String(240), index=True)
    image_path: Mapped[str] = mapped_column(String(500), default="placeholder")
    has_photo: Mapped[bool] = mapped_column(Boolean, default=False)
    dateofbirth: Mapped[str | None] = mapped_column(String(32), nullable=True)
    age: Mapped[float | None] = mapped_column(Float, nullable=True, index=True)
    gender: Mapped[str | None] = mapped_column(String(8), nullable=True, index=True)
    battingstyle: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    bowlingstyle: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    position: Mapped[str] = mapped_column(String(32), index=True)
    raw_position: Mapped[str | None] = mapped_column(String(64), nullable=True)
    updated_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
    continent_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    continent_name: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    country_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    country_name: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    country_image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    source: Mapped[str] = mapped_column(String(32), default="sportmonks", index=True)
    cricinfo_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    raw_playing_role: Mapped[str | None] = mapped_column(String(64), nullable=True)

    # Precomputed model outputs (from the exact notebook CatBoost model)
    predicted_role: Mapped[str | None] = mapped_column(String(32), nullable=True, index=True)
    prob_allrounder: Mapped[float | None] = mapped_column(Float, nullable=True)
    prob_batsman: Mapped[float | None] = mapped_column(Float, nullable=True)
    prob_bowler: Mapped[float | None] = mapped_column(Float, nullable=True)
    prob_wicketkeeper: Mapped[float | None] = mapped_column(Float, nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    cluster_id: Mapped[int | None] = mapped_column(Integer, nullable=True)

    __table_args__ = (
        Index("ix_players_country_pos", "country_name", "position"),
        Index("ix_players_bat_bowl", "battingstyle", "bowlingstyle"),
    )


class Team(Base):
    __tablename__ = "teams"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    code: Mapped[str | None] = mapped_column(String(16), nullable=True)
    image_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    country_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    national_team: Mapped[bool] = mapped_column(Boolean, default=False)
    updated_at: Mapped[str | None] = mapped_column(String(64), nullable=True)
