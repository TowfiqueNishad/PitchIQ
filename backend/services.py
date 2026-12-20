"""Core domain services shared between REST endpoints and the AI Cricket Assistant."""
from __future__ import annotations

import json
import math
from collections import Counter
from typing import Any, Dict, List, Optional

from sqlalchemy import asc, case, desc, func, or_
from sqlalchemy.orm import Session

from backend.config import settings
from backend.ml_service import ml_service
from backend.models import Player, Team
from backend.schemas import (
    CompareResponse,
    FeatureContribution,
    FilterOptions,
    ModelInfo,
    PaginatedPlayers,
    PlayerDetail,
    PlayerSummary,
    PredictRequest,
    PredictResponse,
    RadarPoint,
    SimilarPlayerItem,
    SimilarPlayersResponse,
    SquadAnalyzeResponse,
    SquadSuggestion,
)


def player_to_summary(p: Player) -> PlayerSummary:
    probs: Dict[str, float] = {}
    if p.prob_allrounder is not None:
        probs = {
            "Allrounder": round(float(p.prob_allrounder), 4),
            "Batsman": round(float(p.prob_batsman or 0.0), 4),
            "Bowler": round(float(p.prob_bowler or 0.0), 4),
            "Wicketkeeper": round(float(p.prob_wicketkeeper or 0.0), 4),
        }
    return PlayerSummary(
        id=p.id,
        fullname=p.fullname,
        firstname=p.firstname or "",
        lastname=p.lastname or "",
        image_path=p.image_path,
        has_photo=bool(p.has_photo),
        dateofbirth=p.dateofbirth,
        age=p.age,
        gender=p.gender,
        battingstyle=p.battingstyle,
        bowlingstyle=p.bowlingstyle,
        position=p.position,
        continent_name=p.continent_name,
        country_name=p.country_name,
        country_image_path=p.country_image_path,
        source=p.source or "sportmonks",
        predicted_role=p.predicted_role,
        probabilities=probs,
        confidence=p.confidence,
        cluster_id=p.cluster_id,
    )


def _escape_like(text: str) -> str:
    """Escape SQL LIKE wildcards so a search for '%' or '_' matches literally."""
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def search_players(
    db: Session,
    q: Optional[str] = None,
    country: Optional[str] = None,
    continent: Optional[str] = None,
    role: Optional[str] = None,
    predicted_role: Optional[str] = None,
    age_min: Optional[float] = None,
    age_max: Optional[float] = None,
    battingstyle: Optional[str] = None,
    bowlingstyle: Optional[str] = None,
    gender: Optional[str] = None,
    source: Optional[str] = None,
    sort_by: str = "fullname",
    sort_order: str = "asc",
    page: int = 1,
    page_size: int = 24,
) -> PaginatedPlayers:
    query = db.query(Player)

    q_clean = _escape_like(q.strip()) if q and q.strip() else None
    if q_clean:
        term = f"%{q_clean}%"
        query = query.filter(
            or_(
                Player.fullname.ilike(term, escape="\\"),
                Player.country_name.ilike(term, escape="\\"),
                Player.bowlingstyle.ilike(term, escape="\\"),
            )
        )
    if country:
        query = query.filter(Player.country_name.ilike(country.strip()))
    if continent:
        query = query.filter(Player.continent_name.ilike(continent.strip()))
    if role:
        query = query.filter(Player.position.ilike(role.strip()))
    if predicted_role:
        query = query.filter(Player.predicted_role.ilike(predicted_role.strip()))
    if age_min is not None:
        query = query.filter(Player.age.is_not(None), Player.age >= age_min)
    if age_max is not None:
        query = query.filter(Player.age.is_not(None), Player.age <= age_max)
    if battingstyle:
        query = query.filter(Player.battingstyle == battingstyle.strip())
    if bowlingstyle:
        if bowlingstyle.strip().lower() == "spin":
            query = query.filter(
                Player.bowlingstyle.is_not(None),
                Player.bowlingstyle != "",
                ~Player.bowlingstyle.ilike("%fast%"),
            )
        elif bowlingstyle.strip().lower() == "pace":
            query = query.filter(Player.bowlingstyle.ilike("%fast%"))
        else:
            query = query.filter(Player.bowlingstyle.ilike(f"%{bowlingstyle.strip()}%"))
    if gender:
        query = query.filter(Player.gender == gender.strip().lower())
    if source:
        query = query.filter(Player.source.ilike(f"%{source.strip()}%"))

    total = query.count()

    sort_col_map = {
        "fullname": Player.fullname,
        "age": Player.age,
        "country_name": Player.country_name,
        "position": Player.position,
        "confidence": Player.confidence,
        "id": Player.id,
    }
    col = sort_col_map.get(sort_by, Player.fullname)
    order_fn = desc if sort_order.lower() == "desc" else asc
    if q_clean and sort_by == "fullname" and sort_order.lower() == "asc":
        # Relevance first for searches: exact name, then names starting with the term,
        # then a later word starting with it (e.g. "Azam"), then players with photos.
        relevance = case(
            (func.lower(Player.fullname) == q_clean.lower(), 0),
            (Player.fullname.ilike(f"{q_clean}%", escape="\\"), 1),
            (Player.fullname.ilike(f"% {q_clean}%", escape="\\"), 2),
            else_=3,
        )
        query = query.order_by(relevance, desc(Player.has_photo), asc(Player.fullname), asc(Player.id))
    else:
        query = query.order_by(order_fn(col), asc(Player.id))

    offset = (page - 1) * page_size
    rows = query.offset(offset).limit(page_size).all()
    total_pages = max(1, math.ceil(total / page_size))

    return PaginatedPlayers(
        items=[player_to_summary(r) for r in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_filter_options(db: Session) -> FilterOptions:
    def _distinct(col):
        vals = [r[0] for r in db.query(col).distinct().all() if r[0] is not None and str(r[0]).strip() != ""]
        return sorted(vals)

    return FilterOptions(
        countries=_distinct(Player.country_name),
        continents=_distinct(Player.continent_name),
        roles=_distinct(Player.position),
        batting_styles=_distinct(Player.battingstyle),
        bowling_styles=_distinct(Player.bowlingstyle),
        sources=_distinct(Player.source),
    )


def get_player_detail(db: Session, player_id: int) -> Optional[PlayerDetail]:
    p = db.query(Player).filter(Player.id == player_id).first()
    if not p:
        return None

    pred = ml_service.pipeline.predict_single(
        {
            "dateofbirth": p.dateofbirth,
            "updated_at": p.updated_at or "2023-06-01T00:00:00Z",
            "gender": p.gender or "m",
            "image_path": p.image_path or "placeholder",
            "battingstyle": p.battingstyle,
            "bowlingstyle": p.bowlingstyle,
            "country_name": p.country_name or "Unknown",
            "continent_name": p.continent_name or "Unknown",
        },
        top_k_features=8,
    )

    base = player_to_summary(p)
    return PlayerDetail(
        **base.model_dump(),
        raw_position=p.raw_position,
        raw_playing_role=p.raw_playing_role,
        cricinfo_id=p.cricinfo_id,
        updated_at=p.updated_at,
        cluster_label=ml_service.pipeline.cluster_label(p.cluster_id),
        top_features=[FeatureContribution(**f) for f in pred["top_features"]],
        model_info=ModelInfo(**pred["model_info"]),
    )


def predict_profile(db: Session, req: PredictRequest) -> PredictResponse:
    continent = ml_service.infer_continent(req.country_name, req.continent_name)
    profile = {
        "battingstyle": req.battingstyle,
        "bowlingstyle": req.bowlingstyle,
        "dateofbirth": req.dateofbirth,
        "age": req.age,
        "gender": req.gender or "m",
        "country_name": req.country_name,
        "continent_name": continent,
        "image_path": "https://cdn.sportmonks.com/custom.png" if req.has_photo else "placeholder",
        # The model was trained with the record year as a feature, so an existing
        # player's own updated_at must be passed through to match their stored prediction.
        "updated_at": req.updated_at or "2023-06-01T00:00:00Z",
    }
    res = ml_service.pipeline.predict_single(profile, top_k_features=8)

    similar_items: Optional[List[SimilarPlayerItem]] = None
    cluster_id: Optional[int] = None
    cluster_label: Optional[str] = None

    if req.include_similar:
        neighbors, cid = ml_service.pipeline.get_similar_by_profile(profile, k=req.similar_k)
        cluster_id = cid
        cluster_label = ml_service.pipeline.cluster_label(cid)
        ids = [nid for nid, _ in neighbors]
        players_map = {p.id: p for p in db.query(Player).filter(Player.id.in_(ids)).all()}
        similar_items = [
            SimilarPlayerItem(player=player_to_summary(players_map[nid]), similarity=sim)
            for nid, sim in neighbors
            if nid in players_map
        ]

    return PredictResponse(
        predicted_role=res["predicted_role"],
        confidence=res["confidence"],
        probabilities=res["probabilities"],
        top_features=[FeatureContribution(**f) for f in res["top_features"]],
        model_info=ModelInfo(**res["model_info"]),
        cluster_id=cluster_id,
        cluster_label=cluster_label,
        similar_players=similar_items,
    )


def get_similar_players(db: Session, player_id: int, k: int = 5) -> Optional[SimilarPlayersResponse]:
    player = db.query(Player).filter(Player.id == player_id).first()
    if not player:
        return None
    neighbors, cid = ml_service.pipeline.get_similar_by_id(player_id, k=k)
    ids = [nid for nid, _ in neighbors]
    players_map = {p.id: p for p in db.query(Player).filter(Player.id.in_(ids)).all()}
    items = [
        SimilarPlayerItem(player=player_to_summary(players_map[nid]), similarity=sim)
        for nid, sim in neighbors
        if nid in players_map
    ]
    return SimilarPlayersResponse(
        player_id=player_id,
        cluster_id=cid,
        cluster_label=ml_service.pipeline.cluster_label(cid),
        similar_players=items,
    )


def compare_players(db: Session, player_ids: List[int]) -> CompareResponse:
    players = db.query(Player).filter(Player.id.in_(player_ids)).all()
    by_id = {p.id: p for p in players}
    ordered = [by_id[pid] for pid in player_ids if pid in by_id]
    if len(ordered) < 2:
        raise ValueError("At least 2 valid player IDs are required for comparison.")

    summaries = [player_to_summary(p) for p in ordered]

    def _age_score(age: Optional[float]) -> float:
        if age is None:
            return 50.0
        return round(max(0.0, min(100.0, ((age - 15.0) / 30.0) * 100.0)), 1)

    metrics = [
        ("Batsman Prob", lambda p: round((p.prob_batsman or 0.0) * 100, 1)),
        ("Bowler Prob", lambda p: round((p.prob_bowler or 0.0) * 100, 1)),
        ("Allrounder Prob", lambda p: round((p.prob_allrounder or 0.0) * 100, 1)),
        ("Keeper Prob", lambda p: round((p.prob_wicketkeeper or 0.0) * 100, 1)),
        ("Age Index", lambda p: _age_score(p.age)),
        ("Model Confidence", lambda p: round((p.confidence or 0.0) * 100, 1)),
    ]

    radar_data = [
        # Keyed by player id (as a string): two players can share a full name.
        RadarPoint(metric=label, values={str(p.id): fn(p) for p in ordered})
        for label, fn in metrics
    ]

    return CompareResponse(players=summaries, radar_data=radar_data)


def analyze_squad(db: Session, player_ids: List[int]) -> SquadAnalyzeResponse:
    if len(player_ids) != 11:
        raise ValueError("A squad must contain exactly 11 players.")
    unique_ids = list(dict.fromkeys(player_ids))
    players = db.query(Player).filter(Player.id.in_(unique_ids)).all()
    by_id = {p.id: p for p in players}
    ordered = [by_id[pid] for pid in player_ids if pid in by_id]
    if len(ordered) != 11:
        missing = [pid for pid in player_ids if pid not in by_id]
        raise ValueError(f"Some player IDs were not found: {missing}")

    summaries = [player_to_summary(p) for p in ordered]
    role_counts = Counter(p.position for p in ordered)
    pred_counts = Counter(p.predicted_role or p.position for p in ordered)

    for r in ("Batsman", "Wicketkeeper", "Allrounder", "Bowler"):
        role_counts.setdefault(r, 0)
        pred_counts.setdefault(r, 0)

    pace = 0
    spin = 0
    wrist_spin = 0
    left_arm_bowl = 0
    no_bowl = 0
    left_bat = 0
    right_bat = 0
    unknown_bat = 0

    for p in ordered:
        bs = (p.bowlingstyle or "").lower()
        if not bs:
            no_bowl += 1
        elif "fast" in bs:
            pace += 1
        else:
            spin += 1
            if bs in ("legbreak", "legbreak-googly", "left-arm-chinaman"):
                wrist_spin += 1
        if "left" in bs:
            left_arm_bowl += 1

        bat = (p.battingstyle or "").lower()
        if bat == "left-hand-bat":
            left_bat += 1
        elif bat == "right-hand-bat":
            right_bat += 1
        else:
            unknown_bat += 1

    ages = [p.age for p in ordered if p.age is not None]
    avg_age = round(sum(ages) / len(ages), 1) if ages else None

    score = 100
    strengths: List[str] = []
    weaknesses: List[str] = []
    suggestions: List[SquadSuggestion] = []

    exclude_set = set(unique_ids)

    def _find_candidates(role: Optional[str] = None, bowling_filter: Optional[str] = None, left_bat_only: bool = False):
        q = db.query(Player).filter(~Player.id.in_(exclude_set))
        if role:
            q = q.filter(Player.position == role)
        if bowling_filter == "pace":
            q = q.filter(Player.bowlingstyle.ilike("%fast%"))
        elif bowling_filter == "spin":
            q = q.filter(Player.bowlingstyle.is_not(None), Player.bowlingstyle != "", ~Player.bowlingstyle.ilike("%fast%"))
        elif bowling_filter == "left_arm":
            q = q.filter(Player.bowlingstyle.ilike("%left%"))
        if left_bat_only:
            q = q.filter(Player.battingstyle == "left-hand-bat")
        # Prefer players with higher model confidence and photos
        rows = q.order_by(desc(Player.has_photo), desc(Player.confidence)).limit(3).all()
        return [player_to_summary(r) for r in rows]

    # Check Wicketkeeper
    if role_counts["Wicketkeeper"] == 0:
        score -= 22
        weaknesses.append("No specialist Wicketkeeper in the XI.")
        suggestions.append(
            SquadSuggestion(
                issue="Missing Wicketkeeper",
                recommendation="Add at least 1 specialist Wicketkeeper to handle glovework.",
                suggested_players=_find_candidates(role="Wicketkeeper"),
            )
        )
    elif role_counts["Wicketkeeper"] > 2:
        score -= 8
        weaknesses.append(f"Heavy on keepers ({role_counts['Wicketkeeper']}); consider converting one slot to a bowler or allrounder.")
    else:
        strengths.append(f"Solid glovework coverage ({role_counts['Wicketkeeper']} Wicketkeeper).")

    # Check Bowlers + Allrounders (bowling options)
    bowling_options = role_counts["Bowler"] + role_counts["Allrounder"]
    if bowling_options < 5:
        score -= 20
        weaknesses.append(f"Only {bowling_options} bowling/allrounder options (need at least 5 for a full attack).")
        suggestions.append(
            SquadSuggestion(
                issue="Light Bowling Attack",
                recommendation="Add a specialist Bowler or Allrounder to reach 5+ bowling options.",
                suggested_players=_find_candidates(role="Bowler"),
            )
        )
    else:
        strengths.append(f"Deep bowling unit with {bowling_options} specialist/allrounder options.")

    # Check Batsmen
    if role_counts["Batsman"] < 3:
        score -= 15
        weaknesses.append(f"Only {role_counts['Batsman']} specialist Batsmen; top/middle order may be fragile.")
        suggestions.append(
            SquadSuggestion(
                issue="Thin Batting Core",
                recommendation="Include at least 3-4 specialist Batsmen to anchor the innings.",
                suggested_players=_find_candidates(role="Batsman"),
            )
        )
    else:
        strengths.append(f"Strong batting core with {role_counts['Batsman']} specialist Batsmen.")

    # Check Allrounders
    if role_counts["Allrounder"] == 0:
        score -= 10
        weaknesses.append("No Allrounders to provide lower-order flexibility.")
        suggestions.append(
            SquadSuggestion(
                issue="No Allrounder Balance",
                recommendation="Add 1-2 Allrounders for batting depth and sixth-bowler cover.",
                suggested_players=_find_candidates(role="Allrounder"),
            )
        )
    else:
        strengths.append(f"Good flexibility with {role_counts['Allrounder']} Allrounder(s).")

    # Check Pace / Spin variety
    if pace < 2:
        score -= 12
        weaknesses.append(f"Only {pace} pace bowler(s); vulnerable on seam-friendly pitches.")
        suggestions.append(
            SquadSuggestion(
                issue="Low Pace Coverage",
                recommendation="Add a fast or fast-medium bowler for new-ball and death overs.",
                suggested_players=_find_candidates(role="Bowler", bowling_filter="pace"),
            )
        )
    if spin < 1:
        score -= 12
        weaknesses.append("No spin bowlers in the XI; lacking middle-overs control.")
        suggestions.append(
            SquadSuggestion(
                issue="No Spin Option",
                recommendation="Add a specialist spinner or spin-bowling allrounder.",
                suggested_players=_find_candidates(role="Bowler", bowling_filter="spin"),
            )
        )
    if pace >= 2 and spin >= 1:
        strengths.append(f"Balanced pace/spin attack ({pace} pace, {spin} spin).")

    # Check Left-hand batting variety
    if left_bat < 2:
        score -= 6
        weaknesses.append(f"Only {left_bat} left-handed batter(s); predictable matchups for opposition bowlers.")
        suggestions.append(
            SquadSuggestion(
                issue="Limited Left-Handed Batting",
                recommendation="Add a left-handed batter to disrupt opposition bowling lines.",
                suggested_players=_find_candidates(role="Batsman", left_bat_only=True),
            )
        )
    else:
        strengths.append(f"Good left/right batting mix ({left_bat} left, {right_bat} right).")

    if left_arm_bowl >= 1:
        strengths.append(f"Left-arm bowling angle available ({left_arm_bowl} bowler(s)).")

    score = max(10, min(100, score))

    return SquadAnalyzeResponse(
        players=summaries,
        balance_score=score,
        role_counts=dict(role_counts),
        predicted_role_counts=dict(pred_counts),
        bowling_mix={
            "pace": pace,
            "spin": spin,
            "wrist_spin": wrist_spin,
            "left_arm": left_arm_bowl,
            "none": no_bowl,
        },
        handedness_mix={
            "left_hand_bat": left_bat,
            "right_hand_bat": right_bat,
            "unknown": unknown_bat,
        },
        average_age=avg_age,
        strengths=strengths,
        weaknesses=weaknesses,
        suggestions=suggestions,
    )


def build_insights(db: Session) -> Dict[str, Any]:
    """Aggregate database stats + notebook/figures/results.json for the Insights page."""
    total_players = db.query(func.count(Player.id)).scalar() or 0
    total_countries = db.query(func.count(func.distinct(Player.country_name))).scalar() or 0
    total_teams = db.query(func.count(Team.id)).scalar() or 0

    # Role distribution
    role_rows = db.query(Player.position, func.count(Player.id)).group_by(Player.position).all()
    role_distribution = [{"role": r or "Unknown", "count": int(c)} for r, c in role_rows]

    # Source breakdown
    src_rows = db.query(Player.source, func.count(Player.id)).group_by(Player.source).all()
    source_distribution = [{"source": s or "sportmonks", "count": int(c)} for s, c in src_rows]

    # Top 12 countries with role breakdown
    top_countries = [
        r[0]
        for r in db.query(Player.country_name, func.count(Player.id).label("cnt"))
        .filter(Player.country_name.is_not(None))
        .group_by(Player.country_name)
        .order_by(desc("cnt"))
        .limit(12)
        .all()
    ]
    country_role_rows = (
        db.query(Player.country_name, Player.position, func.count(Player.id))
        .filter(Player.country_name.in_(top_countries))
        .group_by(Player.country_name, Player.position)
        .all()
    )
    country_map: Dict[str, Dict[str, Any]] = {
        c: {"country": c, "Batsman": 0, "Bowler": 0, "Allrounder": 0, "Wicketkeeper": 0, "total": 0}
        for c in top_countries
    }
    for cname, pos, cnt in country_role_rows:
        if cname in country_map and pos in country_map[cname]:
            country_map[cname][pos] = int(cnt)
            country_map[cname]["total"] += int(cnt)
    roles_by_country = list(country_map.values())

    # Age distribution buckets
    ages = [r[0] for r in db.query(Player.age).filter(Player.age.is_not(None)).all()]
    buckets = [
        ("15-19", 15, 20),
        ("20-24", 20, 25),
        ("25-29", 25, 30),
        ("30-34", 30, 35),
        ("35-39", 35, 40),
        ("40-49", 40, 50),
        ("50+", 50, 100),
    ]
    age_distribution = []
    for label, lo, hi in buckets:
        cnt = sum(1 for a in ages if lo <= a < hi)
        age_distribution.append({"bucket": label, "count": cnt})

    # Top 10 bowling styles
    bowl_rows = (
        db.query(Player.bowlingstyle, func.count(Player.id).label("cnt"))
        .filter(Player.bowlingstyle.is_not(None), Player.bowlingstyle != "")
        .group_by(Player.bowlingstyle)
        .order_by(desc("cnt"))
        .limit(10)
        .all()
    )
    # NOTE: never name a Recharts data key "style" — Recharts spreads row fields onto
    # SVG shapes, and a string `style` prop crashes React (minified error #62).
    bowling_styles = [{"bowling_style": s, "count": int(c)} for s, c in bowl_rows]

    # Load notebook results.json
    notebook_results: Dict[str, Any] = {}
    results_path = settings.figures_dir / "results.json"
    if results_path.exists():
        raw_text = results_path.read_text(encoding="utf-8").replace("NaN", "null")
        notebook_results = json.loads(raw_text)

    # Convert test results to clean list for charts
    model_comparison = []
    for model_name, m in notebook_results.get("results", {}).items():
        model_comparison.append(
            {
                "model": model_name,
                "accuracy": m.get("accuracy"),
                "balanced_accuracy": m.get("balanced_accuracy"),
                "f1_macro": m.get("f1_macro"),
                "roc_auc_macro": m.get("roc_auc_macro"),
                "mcc": m.get("mcc"),
            }
        )

    figures = []
    if settings.figures_dir.exists():
        for png in sorted(settings.figures_dir.glob("*.png")):
            figures.append(
                {
                    "filename": png.name,
                    "title": png.stem.replace("_", " ").title(),
                    "url": f"/figures/{png.name}",
                }
            )

    return {
        "summary": {
            "total_players": total_players,
            "total_countries": total_countries,
            "total_teams": total_teams,
            "best_model": notebook_results.get("best_model", "CatBoost"),
            "test_accuracy": notebook_results.get("results", {}).get("CatBoost", {}).get("accuracy", 0.3923),
            "test_roc_auc_macro": notebook_results.get("results", {}).get("CatBoost", {}).get("roc_auc_macro", 0.6605),
            "baseline_accuracy": notebook_results.get("results", {}).get("Baseline (majority)", {}).get("accuracy", 0.3286),
        },
        "role_distribution": role_distribution,
        "source_distribution": source_distribution,
        "roles_by_country": roles_by_country,
        "age_distribution": age_distribution,
        "bowling_styles": bowling_styles,
        "model_comparison": model_comparison,
        "per_class_auc": notebook_results.get("per_class_auc", {}),
        "feature_importance": [
            {"feature": k, "importance": v}
            for k, v in notebook_results.get("importance", {}).items()
        ],
        "clustering": notebook_results.get("clustering", {}),
        "smote": notebook_results.get("smote", {}),
        "figures": figures,
    }
