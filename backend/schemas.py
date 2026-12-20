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


BATTING_STYLES = ("left-hand-bat", "right-hand-bat")
BOWLING_STYLES = (
    "left-arm-chinaman",
    "left-arm-fast",
    "left-arm-fast-medium",
    "legbreak",
    "legbreak-googly",
    "right-arm-fast",
    "right-arm-fast-medium",
    "right-arm-offbreak",
    "slow-left-arm-orthodox",
    "slow-right-arm-orthodox",
)
_EMPTY_STYLE = ("", "none", "unknown", "null")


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
    updated_at: Optional[str] = Field(
        None,
        description=(
            "Profile record timestamp (ISO 8601). Optional; defaults to 2023-06-01. "
            "Pass an existing player's own updated_at to reproduce their stored prediction."
        ),
    )

    @field_validator("battingstyle")
    @classmethod
    def validate_batting(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip().lower() in _EMPTY_STYLE:
            return None
        v = v.strip().lower()
        if v not in BATTING_STYLES:
            raise ValueError(f"battingstyle must be one of {list(BATTING_STYLES)} or empty")
        return v

    @field_validator("bowlingstyle")
    @classmethod
    def validate_bowling(cls, v: Optional[str]) -> Optional[str]:
        if v is None or v.strip().lower() in _EMPTY_STYLE:
            return None
        v = v.strip().lower()
        if v not in BOWLING_STYLES:
            raise ValueError(f"bowlingstyle must be one of {list(BOWLING_STYLES)} or empty")
        return v

    @field_validator("dateofbirth")
    @classmethod
    def validate_dob(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        from datetime import datetime

        try:
            dob = datetime.strptime(v.strip(), "%d-%m-%Y")
        except ValueError as exc:
            raise ValueError("dateofbirth must use DD-MM-YYYY format, e.g. 15-03-2002") from exc
        if not (1930 <= dob.year <= datetime.now().year - 10):
            raise ValueError("dateofbirth must give an age between 10 and 80")
        return v.strip()

    @field_validator("updated_at")
    @classmethod
    def validate_updated_at(cls, v: Optional[str]) -> Optional[str]:
        if v is None or not v.strip():
            return None
        from datetime import datetime

        try:
            datetime.fromisoformat(v.strip().replace("Z", "+00:00"))
        except ValueError as exc:
            raise ValueError("updated_at must be an ISO 8601 timestamp") from exc
        return v.strip()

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

    @field_validator("player_ids")
    @classmethod
    def unique_ids(cls, v: List[int]) -> List[int]:
        if len(set(v)) != len(v):
            raise ValueError("player_ids must not contain duplicates")
        return v


class RadarPoint(BaseModel):
    metric: str
    values: Dict[str, float]


class CompareResponse(BaseModel):
    players: List[PlayerSummary]
    radar_data: List[RadarPoint]


class SquadAnalyzeRequest(BaseModel):
    player_ids: List[int] = Field(..., min_length=11, max_length=11)

    @field_validator("player_ids")
    @classmethod
    def unique_ids(cls, v: List[int]) -> List[int]:
        if len(set(v)) != len(v):
            raise ValueError("A playing XI needs 11 different players (duplicate ids found)")
        return v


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
