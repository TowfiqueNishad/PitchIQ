"""Singleton runtime service for the PitchIQ ML pipeline and similarity index."""
from __future__ import annotations

import logging
from typing import Dict, Optional

import pandas as pd

from backend.config import settings
from ml.pipeline import PitchIQPipeline

logger = logging.getLogger(__name__)


class MLService:
    def __init__(self) -> None:
        self._pipeline: Optional[PitchIQPipeline] = None
        self._country_to_continent: Dict[str, str] = {}

    @property
    def is_loaded(self) -> bool:
        return self._pipeline is not None

    @property
    def pipeline(self) -> PitchIQPipeline:
        if self._pipeline is None:
            self.load()
        assert self._pipeline is not None
        return self._pipeline

    def load(self, fit_similarity: bool = True) -> None:
        if self._pipeline is None:
            logger.info("Loading PitchIQ CatBoost pipeline from %s", settings.artifacts_dir)
            self._pipeline = PitchIQPipeline(
                artifacts_dir=settings.artifacts_dir,
                data_dir=settings.data_dir,
            )
            combined_path = settings.data_dir / "players_combined.csv"
            if combined_path.exists():
                df = pd.read_csv(combined_path, low_memory=False)
                # Build country -> continent lookup for user convenience in /predict
                pairs = df[["country_name", "continent_name"]].dropna().drop_duplicates("country_name")
                self._country_to_continent = dict(zip(pairs["country_name"], pairs["continent_name"]))
                if fit_similarity:
                    logger.info("Fitting NearestNeighbors & KMeans index on %d players...", len(df))
                    self._pipeline.fit_similarity_index(df, n_clusters=3)

    def is_known_country(self, country_name: str) -> bool:
        return country_name in self._country_to_continent

    def infer_continent(self, country_name: str, provided: Optional[str] = None) -> str:
        if provided and provided.strip():
            return provided.strip()
        return self._country_to_continent.get(country_name, "Unknown")


ml_service = MLService()
