"""Pydantic v2 request and response schemas for PitchIQ API."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field, field_validator


class FeatureContribution(BaseModel):
    feature: str
    label: str
    value: Any = None
    contribution: float
    direction: str


class ModelInfo(BaseModel):
    name: str
    test_accuracy: float
    test_roc_auc_macro: float
    baseline_accuracy: float


class PlayerSummary(BaseModel):
    id: int
    fullname: str
    firstname: str = ""
    lastname: str = ""
    image_path: Optional[str] = None
    has_photo: bool = False
    dateofbirth: Optional[str] = None
    age: Optional[float] = None
    gender: Optional[str] = None
    battingstyle: Optional[str] = None
    bowlingstyle: Optional[str] = None
    position: str
    continent_name: Optional[str] = None
    country_name: Optional[str] = None
    country_image_path: Optional[str] = None
    source: str = "sportmonks"
    predicted_role: Optional[str] = None
    probabilities: Dict[str, float] = Field(default_factory=dict)
    confidence: Optional[float] = None
    cluster_id: Optional[int] = None


class PlayerDetail(PlayerSummary):
    raw_position: Optional[str] = None
    raw_playing_role: Optional[str] = None
    cricinfo_id: Optional[str] = None
    updated_at: Optional[str] = None
    cluster_label: Optional[str] = None
    top_features: List[FeatureContribution] = Field(default_factory=list)
    model_info: Optional[ModelInfo] = None


class PaginatedPlayers(BaseModel):
    items: List[PlayerSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class FilterOptions(BaseModel):
    countries: List[str]
    continents: List[str]
    roles: List[str]
    batting_styles: List[str]
    bowling_styles: List[str]
    sources: List[str]


class PredictRequest(BaseModel):
    battingstyle: Optional[str] = Field(None, examples=["left-hand-bat"])
    bowlingstyle: Optional[str] = Field(None, examples=["slow-left-arm-orthodox"])
    dateofbirth: Optional[str] = Field(None, description="DD-MM-YYYY format", examples=["15-03-2002"])
    age: Optional[float] = Field(None, ge=10, le=80, examples=[24])
    gender: Optional[str] = Field("m", description="'m' or 'f'")
    country_name: str = Field(..., min_length=1, examples=["Bangladesh"])
    continent_name: Optional[str] = Field(None, examples=["Asia"])
    has_photo: bool = Field(False)
    include_similar: bool = Field(False, description="Also return top-5 similar pro players (Talent Scout)")
    similar_k: int = Field(5, ge=1, le=15)

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, v: Optional[str]) -> str:
        if not v:
            return "m"
        v_clean = v.strip().lower()
        if v_clean in ("m", "male"):
            return "m"
        if v_clean in ("f", "female"):
            return "f"
        raise ValueError("gender must be 'm' or 'f'")


class SimilarPlayerItem(BaseModel):
    player: PlayerSummary
    similarity: float


class PredictResponse(BaseModel):
    predicted_role: str
    confidence: float
    probabilities: Dict[str, float]
    top_features: List[FeatureContribution]
    model_info: ModelInfo
    cluster_id: Optional[int] = None
    cluster_label: Optional[str] = None
    similar_players: Optional[List[SimilarPlayerItem]] = None


class BatchPredictRow(BaseModel):
    row_index: int
    fullname: Optional[str] = None
    country_name: Optional[str] = None
    actual_position: Optional[str] = None
    predicted_role: str
    confidence: float
    probabilities: Dict[str, float]


class BatchPredictResponse(BaseModel):
    count: int
    predictions: List[BatchPredictRow]


class SimilarPlayersResponse(BaseModel):
    player_id: int
    cluster_id: int
    cluster_label: str
    similar_players: List[SimilarPlayerItem]


class CompareRequest(BaseModel):
    player_ids: List[int] = Field(..., min_length=2, max_length=3)


class RadarPoint(BaseModel):
    metric: str
    values: Dict[str, float]


class CompareResponse(BaseModel):
    players: List[PlayerSummary]
    radar_data: List[RadarPoint]


class SquadAnalyzeRequest(BaseModel):
    player_ids: List[int] = Field(..., min_length=11, max_length=11)


class SquadSuggestion(BaseModel):
    issue: str
    recommendation: str
    suggested_players: List[PlayerSummary] = Field(default_factory=list)


class SquadAnalyzeResponse(BaseModel):
    players: List[PlayerSummary]
    balance_score: int = Field(..., ge=0, le=100)
    role_counts: Dict[str, int]
    predicted_role_counts: Dict[str, int]
    bowling_mix: Dict[str, int]
    handedness_mix: Dict[str, int]
    average_age: Optional[float] = None
    strengths: List[str]
    weaknesses: List[str]
    suggestions: List[SquadSuggestion]


class TeamItem(BaseModel):
    id: int
    name: str
    code: Optional[str] = None
    image_path: Optional[str] = None
    country_id: Optional[int] = None
    national_team: bool = False
    player_count: int = 0


class TeamDetail(TeamItem):
    role_breakdown: Dict[str, int] = Field(default_factory=dict)
    top_players: List[PlayerSummary] = Field(default_factory=list)


class AssistantMessage(BaseModel):
    role: str = Field(..., pattern="^(user|assistant)$")
    content: str


class AssistantChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: List[AssistantMessage] = Field(default_factory=list)


class AssistantToolTrace(BaseModel):
    tool: str
    arguments: Dict[str, Any]
    summary: str


class AssistantChatResponse(BaseModel):
    reply: str
    tools_used: List[AssistantToolTrace] = Field(default_factory=list)
    cited_players: List[PlayerSummary] = Field(default_factory=list)


class AssistantStatusResponse(BaseModel):
    enabled: bool
    provider: Optional[str] = None
    model: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
    version: str
    players_count: int
    teams_count: int
    model_loaded: bool
    assistant_enabled: bool
