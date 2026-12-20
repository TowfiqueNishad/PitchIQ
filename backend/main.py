"""PitchIQ FastAPI Application.

Versioned REST API under /api/v1 with interactive Swagger docs at /docs.
Features:
- SQLite dev / Postgres-ready SQLAlchemy database (19,109 players, 78 teams)
- Exact notebook CatBoost pipeline + TreeSHAP explanations + KMeans/NN similarity
- Rate limiting via slowapi
- Optional X-API-Key header auth when PITCHIQ_API_KEY env var is set
- Static /figures serving for notebook charts
"""
from __future__ import annotations

import io
import logging
from contextlib import asynccontextmanager
from typing import List, Optional

import pandas as pd
from fastapi import APIRouter, Depends, FastAPI, File, Header, HTTPException, Query, Request, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sqlalchemy import desc, func
from sqlalchemy.orm import Session

from backend.assistant import run_assistant_chat
from backend.config import settings
from backend.database import Base, SessionLocal, engine, get_db
from backend.ml_service import ml_service
from backend.models import Player, Team
from backend.schemas import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantStatusResponse,
    BatchPredictResponse,
    BatchPredictRow,
    CompareRequest,
    CompareResponse,
    FilterOptions,
    HealthResponse,
    PaginatedPlayers,
    PlayerDetail,
    PredictRequest,
    PredictResponse,
    SimilarPlayersResponse,
    SquadAnalyzeRequest,
    SquadAnalyzeResponse,
    TeamDetail,
    TeamItem,
)
from backend.seed import seed_database
from backend.services import (
    analyze_squad,
    build_insights,
    compare_players,
    get_filter_options,
    get_player_detail,
    get_similar_players,
    player_to_summary,
    predict_profile,
    search_players,
)

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

limiter = Limiter(key_func=get_remote_address, default_limits=[settings.rate_limit])


def verify_api_key(x_api_key: Optional[str] = Header(default=None, alias="X-API-Key")) -> None:
    """Optional API key guard. Disabled when PITCHIQ_API_KEY is empty."""
    expected = settings.pitchiq_api_key.strip()
    if expected and x_api_key != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing X-API-Key header.",
        )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(Player).count() == 0:
            logger.info("Database empty — auto-seeding from CSVs...")
            seed_database(db=db, force=False)
    finally:
        db.close()

    ml_service.load(fit_similarity=True)
    yield


app = FastAPI(
    title="PitchIQ Cricket Analytics API",
    description=(
        "REST API powering PitchIQ — CatBoost role prediction, TreeSHAP explanations, "
        "19,109-player explorer, similarity search, squad analyzer, and grounded AI Cricket Assistant."
    ),
    version=settings.app_version,
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve notebook figures as static PNGs at /figures/<filename>
if settings.figures_dir.exists():
    app.mount("/figures", StaticFiles(directory=str(settings.figures_dir)), name="figures")

router = APIRouter(prefix=settings.api_prefix, dependencies=[Depends(verify_api_key)])


@router.get("/health", response_model=HealthResponse, tags=["System"])
@limiter.limit(settings.rate_limit)
def health(request: Request, db: Session = Depends(get_db)):
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        players_count=db.query(func.count(Player.id)).scalar() or 0,
        teams_count=db.query(func.count(Team.id)).scalar() or 0,
        model_loaded=ml_service.is_loaded,
        assistant_enabled=settings.assistant_enabled,
    )


@router.get("/players/filters", response_model=FilterOptions, tags=["Players"])
@limiter.limit(settings.rate_limit)
def players_filters(request: Request, db: Session = Depends(get_db)):
    return get_filter_options(db)


@router.get("/players", response_model=PaginatedPlayers, tags=["Players"])
@limiter.limit(settings.rate_limit)
def list_players(
    request: Request,
    q: Optional[str] = Query(None, description="Search by player name, country, or bowling style"),
    country: Optional[str] = Query(None),
    continent: Optional[str] = Query(None),
    role: Optional[str] = Query(None, description="Actual role: Batsman, Bowler, Allrounder, Wicketkeeper"),
    predicted_role: Optional[str] = Query(None),
    age_min: Optional[float] = Query(None, ge=10, le=80),
    age_max: Optional[float] = Query(None, ge=10, le=80),
    battingstyle: Optional[str] = Query(None),
    bowlingstyle: Optional[str] = Query(None),
    gender: Optional[str] = Query(None, pattern="^(m|f)$"),
    source: Optional[str] = Query(None),
    sort_by: str = Query("fullname", pattern="^(fullname|age|country_name|position|confidence|id)$"),
    sort_order: str = Query("asc", pattern="^(asc|desc)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(24, ge=1, le=100),
    db: Session = Depends(get_db),
):
    return search_players(
        db=db,
        q=q,
        country=country,
        continent=continent,
        role=role,
        predicted_role=predicted_role,
        age_min=age_min,
        age_max=age_max,
        battingstyle=battingstyle,
        bowlingstyle=bowlingstyle,
        gender=gender,
        source=source,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get("/players/{player_id}", response_model=PlayerDetail, tags=["Players"])
@limiter.limit(settings.rate_limit)
def get_player(request: Request, player_id: int, db: Session = Depends(get_db)):
    detail = get_player_detail(db, player_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Player with id {player_id} not found.")
    return detail


@router.get("/players/{player_id}/similar", response_model=SimilarPlayersResponse, tags=["Players"])
@limiter.limit(settings.rate_limit)
def similar_players(
    request: Request,
    player_id: int,
    k: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
):
    res = get_similar_players(db, player_id, k=k)
    if not res:
        raise HTTPException(status_code=404, detail=f"Player with id {player_id} not found.")
    return res


@router.post("/predict", response_model=PredictResponse, tags=["Predictions"])
@limiter.limit(settings.rate_limit)
def predict_role(request: Request, body: PredictRequest, db: Session = Depends(get_db)):
    if body.country_name != "Unknown" and not ml_service.is_known_country(body.country_name):
        raise HTTPException(
            status_code=422,
            detail=f"Unknown country '{body.country_name}'. Use a country from GET /players/filters, or 'Unknown'.",
        )
    return predict_profile(db, body)


@router.post("/predict/batch", response_model=BatchPredictResponse, tags=["Predictions"])
@limiter.limit("20/minute")
async def predict_batch(request: Request, file: UploadFile = File(...)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")

    raw_bytes = await file.read()
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="CSV file too large (max 5 MB).")

    try:
        df = pd.read_csv(io.BytesIO(raw_bytes))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {exc}") from exc

    if df.empty:
        raise HTTPException(status_code=400, detail="Uploaded CSV contains no rows.")
    if len(df) > 1000:
        raise HTTPException(status_code=400, detail="Batch CSV limit is 1,000 rows per request.")

    if "country_name" not in df.columns:
        raise HTTPException(
            status_code=400,
            detail=(
                "CSV must have a 'country_name' column. Optional columns: fullname, dateofbirth "
                "(DD-MM-YYYY), gender, battingstyle, bowlingstyle, continent_name, position."
            ),
        )

    # Fill missing optional columns with defaults matching the players CSV schema
    defaults = {
        "dateofbirth": None,
        "updated_at": "2023-06-01T00:00:00Z",
        "gender": "m",
        "image_path": "placeholder",
        "battingstyle": None,
        "bowlingstyle": None,
        "country_name": "Unknown",
        "continent_name": "Unknown",
    }
    for col, default_val in defaults.items():
        if col not in df.columns:
            df[col] = default_val
        elif col == "updated_at":
            df[col] = df[col].fillna(default_val)

    # Unparseable timestamps would crash feature building (HTTP 500); fall back to the default.
    parsed = pd.to_datetime(df["updated_at"], errors="coerce", utc=True)
    df["updated_at"] = parsed.dt.strftime("%Y-%m-%dT%H:%M:%SZ").fillna(defaults["updated_at"])
    for col in ("battingstyle", "bowlingstyle"):
        df[col] = df[col].astype("object").where(df[col].notna(), None)

    preds = ml_service.pipeline.predict_dataframe(df)
    rows: List[BatchPredictRow] = []
    for idx, pred in enumerate(preds):
        src = df.iloc[idx]
        fullname = str(src["fullname"]) if "fullname" in df.columns and pd.notna(src["fullname"]) else None
        country = str(src["country_name"]) if pd.notna(src["country_name"]) else None
        actual_pos = str(src["position"]) if "position" in df.columns and pd.notna(src["position"]) else None
        rows.append(
            BatchPredictRow(
                row_index=idx,
                fullname=fullname,
                country_name=country,
                actual_position=actual_pos,
                predicted_role=pred["predicted_role"],
                confidence=pred["confidence"],
                probabilities=pred["probabilities"],
            )
        )

    return BatchPredictResponse(count=len(rows), predictions=rows)


@router.post("/compare", response_model=CompareResponse, tags=["Analytics"])
@limiter.limit(settings.rate_limit)
def compare(request: Request, body: CompareRequest, db: Session = Depends(get_db)):
    try:
        return compare_players(db, body.player_ids)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/squad/analyze", response_model=SquadAnalyzeResponse, tags=["Analytics"])
@limiter.limit(settings.rate_limit)
def squad_analyze(request: Request, body: SquadAnalyzeRequest, db: Session = Depends(get_db)):
    try:
        return analyze_squad(db, body.player_ids)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/teams", response_model=List[TeamItem], tags=["Teams"])
@limiter.limit(settings.rate_limit)
def list_teams(
    request: Request,
    national_only: bool = Query(False),
    db: Session = Depends(get_db),
):
    q = db.query(Team)
    if national_only:
        q = q.filter(Team.national_team.is_(True))
    teams = q.order_by(desc(Team.national_team), Team.name).all()

    counts = dict(
        db.query(Player.country_name, func.count(Player.id))
        .group_by(Player.country_name)
        .all()
    )
    return [
        TeamItem(
            id=t.id,
            name=t.name,
            code=t.code,
            image_path=t.image_path,
            country_id=t.country_id,
            national_team=t.national_team,
            player_count=int(counts.get(t.name, 0)),
        )
        for t in teams
    ]


@router.get("/teams/{team_id}", response_model=TeamDetail, tags=["Teams"])
@limiter.limit(settings.rate_limit)
def get_team(request: Request, team_id: int, db: Session = Depends(get_db)):
    team = db.query(Team).filter(Team.id == team_id).first()
    if not team:
        raise HTTPException(status_code=404, detail=f"Team with id {team_id} not found.")

    role_rows = (
        db.query(Player.position, func.count(Player.id))
        .filter(Player.country_name == team.name)
        .group_by(Player.position)
        .all()
    )
    breakdown = {r: int(c) for r, c in role_rows if r}
    total = sum(breakdown.values())
    top_players = (
        db.query(Player)
        .filter(Player.country_name == team.name)
        .order_by(desc(Player.has_photo), desc(Player.confidence))
        .limit(12)
        .all()
    )
    return TeamDetail(
        id=team.id,
        name=team.name,
        code=team.code,
        image_path=team.image_path,
        country_id=team.country_id,
        national_team=team.national_team,
        player_count=total,
        role_breakdown=breakdown,
        top_players=[player_to_summary(p) for p in top_players],
    )


@router.get("/insights", tags=["Analytics"])
@limiter.limit(settings.rate_limit)
def insights(request: Request, db: Session = Depends(get_db)):
    return build_insights(db)


@router.get("/assistant/status", response_model=AssistantStatusResponse, tags=["Assistant"])
def assistant_status():
    return AssistantStatusResponse(
        enabled=settings.assistant_enabled,
        provider=settings.llm_provider if settings.assistant_enabled else None,
        model=settings.llm_model or None,
    )


@router.post("/assistant/chat", response_model=AssistantChatResponse, tags=["Assistant"])
@limiter.limit("30/minute")
async def assistant_chat(request: Request, body: AssistantChatRequest, db: Session = Depends(get_db)):
    if not settings.assistant_enabled:
        raise HTTPException(
            status_code=503,
            detail="Cricket Assistant is not configured. Set LLM_API_KEY in backend/.env to enable it.",
        )
    try:
        return await run_assistant_chat(db, body)
    except Exception as exc:
        # Log details server-side only. Never echo provider errors to clients:
        # they can contain request URLs, headers or other secrets.
        logger.exception("Assistant chat error")
        raise HTTPException(
            status_code=502,
            detail="The Cricket Assistant is temporarily unavailable. Please try again shortly.",
        ) from exc


app.include_router(router)


@app.get("/health", response_model=HealthResponse, tags=["System"])
def root_health(db: Session = Depends(get_db)):
    return HealthResponse(
        status="ok",
        version=settings.app_version,
        players_count=db.query(func.count(Player.id)).scalar() or 0,
        teams_count=db.query(func.count(Team.id)).scalar() or 0,
        model_loaded=ml_service.is_loaded,
        assistant_enabled=settings.assistant_enabled,
    )


@app.get("/", tags=["System"])
def root():
    return {
        "name": "PitchIQ API",
        "version": settings.app_version,
        "docs": "/docs",
        "api_prefix": settings.api_prefix,
    }
