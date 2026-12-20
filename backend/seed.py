"""Seed script: loads data/players_combined.csv (19,109 players) and data/teams.csv (78 teams)
into the configured database (SQLite or Postgres), precomputing model predictions and KMeans
cluster IDs so explorer/compare/squad queries are instant.

Usage:
    python -m backend.seed
    python -m backend.seed --force
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd
from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.config import settings  # noqa: E402
from backend.database import Base, SessionLocal, engine  # noqa: E402
from backend.models import Player, Team  # noqa: E402
from ml.pipeline import POSITION_MAP, PitchIQPipeline, build_features  # noqa: E402


def _clean_str(val: Any) -> Optional[str]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    s = str(val).strip()
    return s if s else None


def _clean_int(val: Any) -> Optional[int]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return None


def _clean_float(val: Any) -> Optional[float]:
    if val is None or (isinstance(val, float) and np.isnan(val)):
        return None
    return round(float(val), 2)


def seed_database(db: Optional[Session] = None, force: bool = False) -> tuple[int, int]:
    """Populate teams and players tables. Returns (players_count, teams_count)."""
    Base.metadata.create_all(bind=engine)
    own_session = db is None
    session = SessionLocal() if own_session else db
    assert session is not None

    try:
        existing_players = session.query(Player).count()
        existing_teams = session.query(Team).count()
        if existing_players > 0 and existing_teams > 0 and not force:
            return existing_players, existing_teams

        if force:
            session.query(Player).delete()
            session.query(Team).delete()
            session.commit()

        teams_df = pd.read_csv(settings.data_dir / "teams.csv")
        players_df = pd.read_csv(settings.data_dir / "players_combined.csv", low_memory=False)

        # Deduplicate IDs defensively
        players_df = players_df.drop_duplicates(subset=["id"], keep="first").reset_index(drop=True)
        teams_df = teams_df.drop_duplicates(subset=["id"], keep="first").reset_index(drop=True)

        # Insert teams
        team_objs = []
        for _, row in teams_df.iterrows():
            team_objs.append(
                Team(
                    id=int(row["id"]),
                    name=str(row["name"]),
                    code=_clean_str(row.get("code")),
                    image_path=_clean_str(row.get("image_path")),
                    country_id=_clean_int(row.get("country_id")),
                    national_team=bool(row.get("national_team") is True or str(row.get("national_team")).upper() == "TRUE"),
                    updated_at=_clean_str(row.get("updated_at")),
                )
            )
        session.bulk_save_objects(team_objs)
        session.commit()

        # Run ML pipeline once over all 19,109 players for precomputed probabilities & clusters
        pipe = PitchIQPipeline(artifacts_dir=settings.artifacts_dir, data_dir=settings.data_dir)
        featured_df = build_features(players_df, teams_df, country_size=pipe.config["country_size"])
        preds = pipe.predict_dataframe(players_df)
        pipe.fit_similarity_index(players_df, n_clusters=3)
        clusters = pipe._cluster_assignments

        # Insert players in chunks
        chunk_size = 2000
        total_inserted = 0
        for start in range(0, len(players_df), chunk_size):
            end = min(start + chunk_size, len(players_df))
            batch = []
            for i in range(start, end):
                row = players_df.iloc[i]
                feat = featured_df.iloc[i]
                pred = preds[i]
                raw_pos = _clean_str(row.get("position")) or "Batsman"
                norm_pos = POSITION_MAP.get(raw_pos, raw_pos)
                img = _clean_str(row.get("image_path")) or "placeholder"
                probs = pred["probabilities"]

                batch.append(
                    Player(
                        id=int(row["id"]),
                        firstname=_clean_str(row.get("firstname")) or "",
                        lastname=_clean_str(row.get("lastname")) or "",
                        fullname=_clean_str(row.get("fullname")) or f"Player {int(row['id'])}",
                        image_path=img,
                        has_photo=bool(int(feat["has_photo"]) == 1),
                        dateofbirth=_clean_str(row.get("dateofbirth")),
                        age=_clean_float(feat["age"]),
                        gender=_clean_str(row.get("gender")),
                        battingstyle=_clean_str(row.get("battingstyle")),
                        bowlingstyle=_clean_str(row.get("bowlingstyle")),
                        position=norm_pos,
                        raw_position=raw_pos,
                        updated_at=_clean_str(row.get("updated_at")),
                        continent_id=_clean_int(row.get("continent_id")),
                        continent_name=_clean_str(row.get("continent_name")),
                        country_id=_clean_int(row.get("country_id")),
                        country_name=_clean_str(row.get("country_name")),
                        country_image_path=_clean_str(row.get("country_image_path")),
                        source=_clean_str(row.get("source")) or "sportmonks",
                        cricinfo_id=_clean_str(row.get("cricinfo_id")),
                        raw_playing_role=_clean_str(row.get("raw_playing_role")),
                        predicted_role=pred["predicted_role"],
                        prob_allrounder=probs.get("Allrounder"),
                        prob_batsman=probs.get("Batsman"),
                        prob_bowler=probs.get("Bowler"),
                        prob_wicketkeeper=probs.get("Wicketkeeper"),
                        confidence=pred["confidence"],
                        cluster_id=int(clusters[i]) if clusters is not None else 0,
                    )
                )
            session.bulk_save_objects(batch)
            session.commit()
            total_inserted += len(batch)

        return total_inserted, len(team_objs)
    finally:
        if own_session:
            session.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Seed PitchIQ database from CSV files.")
    parser.add_argument("--force", action="store_true", help="Clear and re-seed all tables.")
    args = parser.parse_args()
    p_count, t_count = seed_database(force=args.force)
    print(f"Seeded PitchIQ DB: {p_count} players, {t_count} teams.")
