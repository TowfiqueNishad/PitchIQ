"""PitchIQ Cricket Assistant: LLM integration with strict tool/function calling.

Supports:
- Gemini (Google AI Studio, LLM_PROVIDER=gemini)
- Anthropic (Claude, LLM_PROVIDER=anthropic)
- OpenAI (GPT, LLM_PROVIDER=openai)

The assistant is grounded strictly in PitchIQ's own tools:
- search_players
- predict_role
- similar_players
- analyze_squad
It never invents match statistics (runs/wickets/averages) because the dataset only has
player profile attributes (batting style, bowling style, age, gender, country, role).
"""
from __future__ import annotations

import asyncio
import json
import logging
import re
from typing import Any, Dict, List, Tuple

import httpx
from sqlalchemy.orm import Session

from backend.config import settings
from backend.schemas import (
    AssistantChatRequest,
    AssistantChatResponse,
    AssistantToolTrace,
    PlayerSummary,
    PredictRequest,
)
from backend.services import analyze_squad, get_similar_players, predict_profile, search_players

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are PitchIQ Cricket Assistant, an expert cricket analytics assistant.
IMPORTANT DATA RULES:
1. You ONLY have access to player profile attributes (batting style, bowling style, age, gender, country, continent, playing role, and CatBoost role-prediction probabilities). There are NO match statistics (no runs, batting averages, strike rates, or wickets). Never invent or guess match stats.
2. Always use the provided tools to fetch real players, predictions, similar players, or squad analyses before answering factual questions.
3. Cite exact player names, IDs, countries, styles, and probabilities returned by the tools.
4. Be honest when discussing the ML model: it achieves ~39.2% accuracy (vs 32.9% majority baseline) and 0.6605 macro ROC AUC across 4 roles using profile attributes only.
5. Keep answers concise, structured, and helpful for cricket fans, coaches, and selectors."""

TOOL_SPECS = [
    {
        "name": "search_players",
        "description": "Search and filter the 19,109-player PitchIQ database by name, country, role, batting style, bowling style (e.g. 'slow-left-arm-orthodox', 'spin', 'pace', 'legbreak'), age range, or gender.",
        "parameters": {
            "type": "object",
            "properties": {
                "q": {"type": "string", "description": "Optional name/keyword search"},
                "country": {"type": "string", "description": "Country name e.g. Bangladesh, India, Australia"},
                "role": {"type": "string", "enum": ["Batsman", "Bowler", "Allrounder", "Wicketkeeper"]},
                "battingstyle": {"type": "string", "description": "e.g. left-hand-bat, right-hand-bat"},
                "bowlingstyle": {"type": "string", "description": "e.g. slow-left-arm-orthodox, legbreak, right-arm-fast-medium, spin, pace"},
                "age_min": {"type": "number"},
                "age_max": {"type": "number"},
                "limit": {"type": "integer", "description": "Max players to return (1-10, default 5)"},
            },
        },
    },
    {
        "name": "predict_role",
        "description": "Run the PitchIQ CatBoost model to predict a player's playing role and probabilities from their profile.",
        "parameters": {
            "type": "object",
            "properties": {
                "country_name": {"type": "string"},
                "battingstyle": {"type": "string"},
                "bowlingstyle": {"type": "string"},
                "age": {"type": "number"},
                "gender": {"type": "string", "enum": ["m", "f"]},
            },
            "required": ["country_name"],
        },
    },
    {
        "name": "similar_players",
        "description": "Find the top-k most similar players in the dataset to a given player ID in the model's feature space.",
        "parameters": {
            "type": "object",
            "properties": {
                "player_id": {"type": "integer"},
                "k": {"type": "integer", "description": "Number of similar players (1-10, default 5)"},
            },
            "required": ["player_id"],
        },
    },
    {
        "name": "analyze_squad",
        "description": "Analyze a Playing XI (exactly 11 player IDs) for role balance, pace/spin mix, left/right mix, weaknesses, and replacement suggestions.",
        "parameters": {
            "type": "object",
            "properties": {
                "player_ids": {
                    "type": "array",
                    "items": {"type": "integer"},
                    "description": "Exactly 11 player IDs",
                }
            },
            "required": ["player_ids"],
        },
    },
]


def _execute_tool(
    db: Session,
    name: str,
    args: Dict[str, Any],
    cited_map: Dict[int, PlayerSummary],
) -> Tuple[Dict[str, Any], str]:
    """Execute one of the 4 grounded PitchIQ tools and collect cited players."""
    try:
        if name == "search_players":
            limit = max(1, min(10, int(args.get("limit") or 5)))
            raw_bowl = args.get("bowlingstyle")
            if isinstance(raw_bowl, str):
                rb = raw_bowl.strip().lower()
                if "left" in rb and ("spin" in rb or "orthodox" in rb):
                    raw_bowl = "slow-left-arm"
                elif "chinaman" in rb or ("left" in rb and "wrist" in rb):
                    raw_bowl = "left-arm-chinaman"
                elif "leg" in rb and "spin" in rb:
                    raw_bowl = "legbreak"
                elif "off" in rb and "spin" in rb:
                    raw_bowl = "offbreak"
                elif "fast" in rb or "pace" in rb or "seam" in rb:
                    raw_bowl = "pace"
                elif "spin" in rb:
                    raw_bowl = "spin"
            res = search_players(
                db,
                q=args.get("q"),
                country=args.get("country"),
                role=args.get("role"),
                battingstyle=args.get("battingstyle"),
                bowlingstyle=raw_bowl,
                age_min=args.get("age_min"),
                age_max=args.get("age_max"),
                sort_by="confidence",
                sort_order="desc",
                page=1,
                page_size=limit,
            )
            for p in res.items:
                cited_map[p.id] = p
            payload = {
                "total_matches": res.total,
                "players": [
                    {
                        "id": p.id,
                        "fullname": p.fullname,
                        "country": p.country_name,
                        "role": p.position,
                        "predicted_role": p.predicted_role,
                        "confidence": p.confidence,
                        "age": p.age,
                        "battingstyle": p.battingstyle,
                        "bowlingstyle": p.bowlingstyle,
                    }
                    for p in res.items
                ],
            }
            return payload, f"Found {res.total} players (showing {len(res.items)})"

        if name == "predict_role":
            req = PredictRequest(
                country_name=args.get("country_name", "Bangladesh"),
                battingstyle=args.get("battingstyle"),
                bowlingstyle=args.get("bowlingstyle"),
                age=args.get("age"),
                gender=args.get("gender") or "m",
                include_similar=True,
                similar_k=3,
            )
            res = predict_profile(db, req)
            if res.similar_players:
                for item in res.similar_players:
                    cited_map[item.player.id] = item.player
            payload = {
                "predicted_role": res.predicted_role,
                "confidence": res.confidence,
                "probabilities": res.probabilities,
                "top_features": [f.model_dump() for f in res.top_features[:5]],
                "similar_pros": [
                    {"id": s.player.id, "fullname": s.player.fullname, "country": s.player.country_name, "similarity": s.similarity}
                    for s in (res.similar_players or [])
                ],
            }
            return payload, f"Predicted {res.predicted_role} ({res.confidence*100:.1f}%)"

        if name == "similar_players":
            pid = int(args["player_id"])
            k = max(1, min(10, int(args.get("k") or 5)))
            res = get_similar_players(db, pid, k=k)
            if not res:
                return {"error": f"Player {pid} not found"}, f"Player {pid} not found"
            for item in res.similar_players:
                cited_map[item.player.id] = item.player
            payload = {
                "player_id": res.player_id,
                "cluster": res.cluster_label,
                "similar_players": [
                    {
                        "id": s.player.id,
                        "fullname": s.player.fullname,
                        "country": s.player.country_name,
                        "role": s.player.position,
                        "bowlingstyle": s.player.bowlingstyle,
                        "similarity": s.similarity,
                    }
                    for s in res.similar_players
                ],
            }
            return payload, f"Found {len(res.similar_players)} similar players"

        if name == "analyze_squad":
            ids = [int(x) for x in args.get("player_ids", [])]
            res = analyze_squad(db, ids)
            for p in res.players:
                cited_map[p.id] = p
            payload = {
                "balance_score": res.balance_score,
                "role_counts": res.role_counts,
                "bowling_mix": res.bowling_mix,
                "handedness_mix": res.handedness_mix,
                "average_age": res.average_age,
                "strengths": res.strengths,
                "weaknesses": res.weaknesses,
            }
            return payload, f"Squad balance score: {res.balance_score}/100"

        return {"error": f"Unknown tool: {name}"}, f"Unknown tool {name}"
    except Exception as exc:
        logger.warning("Tool %s failed: %s", name, exc)
        return {"error": str(exc)}, f"Error: {exc}"


def _format_grounded_reply(
    user_message: str,
    last_tool_name: str,
    last_result: Dict[str, Any],
) -> str:
    """Build a concise, factual Markdown reply directly from grounded tool output."""
    if last_tool_name == "search_players":
        players = last_result.get("players") or []
        total = last_result.get("total_matches", len(players))
        if not players:
            return (
                f"I searched the PitchIQ database for your query (\"{user_message}\") "
                "and found **0 matching players**. Try broadening the country, role, or bowling style."
            )
        lines = [
            f"Here are **{len(players)} matching players** (out of **{total:,}** total matches in PitchIQ's profile database):\n"
        ]
        for p in players:
            age_str = f"Age {round(p['age'])}" if p.get("age") else "Age N/A"
            bat = p.get("battingstyle") or "bat N/A"
            bowl = p.get("bowlingstyle") or "no bowling style"
            conf = f"{round((p.get('confidence') or 0) * 100)}%"
            lines.append(
                f"- **{p['fullname']}** (ID `{p['id']}`, {p.get('country') or 'Unknown'}) — "
                f"Role: **{p['role']}** | ML Predicted: {p.get('predicted_role')} ({conf}) | "
                f"{age_str} | {bat} | {bowl}"
            )
        lines.append(
            "\n*Note: PitchIQ contains profile attributes only (no match stats such as runs or wickets).*"
        )
        return "\n".join(lines)

    if last_tool_name == "predict_role":
        role = last_result.get("predicted_role", "Unknown")
        conf = round((last_result.get("confidence") or 0) * 100, 1)
        probs = last_result.get("probabilities") or {}
        prob_str = ", ".join(f"{k}: {round(v * 100, 1)}%" for k, v in probs.items())
        pros = last_result.get("similar_pros") or []
        lines = [
            f"### CatBoost Role Prediction: **{role}** ({conf}% confidence)\n",
            f"- **Class probabilities:** {prob_str}",
        ]
        if pros:
            lines.append("- **Closest pro profiles:** " + ", ".join(f"**{p['fullname']}** ({p['country']})" for p in pros))
        lines.append(
            "\n*Model honesty: ~39.2% 4-role test accuracy (vs 32.9% baseline), 0.6605 macro ROC AUC, profile attributes only.*"
        )
        return "\n".join(lines)

    return "I fetched the latest PitchIQ data for your query. See the cited player cards below for full details."


def _local_grounded_fallback(
    db: Session,
    user_message: str,
    traces: List[AssistantToolTrace],
    cited_map: Dict[int, PlayerSummary],
) -> str:
    """Fallback when the upstream LLM provider hits a rate limit (429) or transient error:
    parses the user's intent and executes our exact PitchIQ tools so the user still gets
    real, grounded players and numbers."""
    text = user_message.lower()

    # Detect country
    known_countries = [
        "Bangladesh", "India", "Pakistan", "Australia", "England", "New Zealand",
        "South Africa", "Sri Lanka", "West Indies", "Afghanistan", "Zimbabwe",
        "Nepal", "Scotland", "Netherlands", "Ireland Republic", "USA", "Canada",
        "United Arab Emirates", "Oman", "Namibia", "Germany", "Italy", "Spain",
    ]
    country = next((c for c in known_countries if c.lower() in text), None)

    # Detect role
    role = None
    if "wicketkeeper" in text or "keeper" in text or "wk" in text.split():
        role = "Wicketkeeper"
    elif "allrounder" in text or "all-rounder" in text:
        role = "Allrounder"
    elif "batsman" in text or "batter" in text:
        role = "Batsman"
    elif "bowler" in text or "spinner" in text or "pacer" in text:
        role = "Bowler"

    # Detect batting & bowling style
    battingstyle = "left-hand-bat" if ("left-hand bat" in text or "left hand bat" in text or "left-handed" in text) else (
        "right-hand-bat" if ("right-hand bat" in text or "right hand bat" in text) else None
    )
    bowlingstyle = None
    if "left-arm" in text and ("spin" in text or "orthodox" in text):
        bowlingstyle = "left-arm spinner"
    elif "chinaman" in text:
        bowlingstyle = "left-arm-chinaman"
    elif "legbreak" in text or "leg-spin" in text or "leg spin" in text:
        bowlingstyle = "legbreak"
    elif "offbreak" in text or "off-spin" in text or "off spin" in text:
        bowlingstyle = "offbreak"
    elif "left-arm" in text and ("fast" in text or "pace" in text or "pacer" in text):
        bowlingstyle = "left-arm-fast"
    elif "fast" in text or "pace" in text or "pacer" in text:
        bowlingstyle = "pace"
    elif "spin" in text:
        bowlingstyle = "spin"

    # Detect age
    age_match = re.search(r"\b(\d{2})\s*(?:-?\s*year|yo|yrs)\b", text)
    under_match = re.search(r"under\s+(?:age\s+)?(\d{2})\b", text)

    if "predict" in text:
        fargs: Dict[str, Any] = {
            "country_name": country or "Bangladesh",
            "battingstyle": battingstyle or "right-hand-bat",
            "bowlingstyle": bowlingstyle,
            "age": int(age_match.group(1)) if age_match else 23,
            "gender": "f" if ("female" in text or "women" in text) else "m",
        }
        result, summary = _execute_tool(db, "predict_role", fargs, cited_map)
        traces.append(AssistantToolTrace(tool="predict_role", arguments=fargs, summary=summary))
        return _format_grounded_reply(user_message, "predict_role", result)

    search_args: Dict[str, Any] = {
        "country": country,
        "role": role if not bowlingstyle else None,
        "battingstyle": battingstyle,
        "bowlingstyle": bowlingstyle,
        "age_max": int(under_match.group(1)) if under_match else None,
        "limit": 5,
    }
    search_args = {k: v for k, v in search_args.items() if v is not None}
    if not search_args or list(search_args.keys()) == ["limit"]:
        # Fall back to keyword search using the longest non-stopword token
        words = [w for w in re.findall(r"[a-zA-Z]{3,}", user_message) if w.lower() not in {"who", "what", "find", "show", "the", "from", "for", "with", "could", "replace", "injured", "player", "players", "cricket"}]
        if words:
            search_args["q"] = words[0]
    result, summary = _execute_tool(db, "search_players", search_args, cited_map)
    traces.append(AssistantToolTrace(tool="search_players", arguments=search_args, summary=summary))
    return _format_grounded_reply(user_message, "search_players", result)


async def _chat_gemini(
    db: Session,
    req: AssistantChatRequest,
    traces: List[AssistantToolTrace],
    cited_map: Dict[int, PlayerSummary],
) -> str:
    # Prefer fast Gemini Flash models with thinkingBudget=0 so tool-calling replies
    # finish in ~2-4s instead of 60s+ (avoiding Render/Cloudflare gateway timeouts).
    candidate_models = (
        [settings.llm_model]
        if settings.llm_model
        else ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest"]
    )
    # Send the key as a header, never in the URL: httpx error messages include the
    # full URL, so a ?key= query parameter would leak the key into logs/responses.
    headers = {"x-goog-api-key": settings.effective_llm_api_key}

    contents: List[Dict[str, Any]] = []
    for m in req.history[-8:]:
        contents.append({"role": "user" if m.role == "user" else "model", "parts": [{"text": m.content}]})
    contents.append({"role": "user", "parts": [{"text": req.message}]})

    tools_payload = [{"functionDeclarations": TOOL_SPECS}]
    last_tool_name = ""
    last_tool_result: Dict[str, Any] = {}

    async with httpx.AsyncClient(timeout=25.0) as client:
        active_model = candidate_models[0]

        def _strip_thought_sigs(msgs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
            cleaned = []
            for msg in msgs:
                new_parts = []
                for p in msg.get("parts", []):
                    if isinstance(p, dict):
                        new_parts.append({k: v for k, v in p.items() if k != "thoughtSignature"})
                    else:
                        new_parts.append(p)
                cleaned.append({**msg, "parts": new_parts})
            return cleaned

        async def _post_gemini(payload: Dict[str, Any]) -> Dict[str, Any]:
            nonlocal active_model
            last_exc: Exception | None = None
            models_to_try = [active_model] + [m for m in candidate_models if m != active_model]
            for idx, m in enumerate(models_to_try):
                url = f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent"
                gen_cfg: Dict[str, Any] = {"maxOutputTokens": 1024, "temperature": 0.4}
                if "2.5" in m or "latest" in m:
                    gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}
                req_contents = payload["contents"] if m == active_model else _strip_thought_sigs(payload["contents"])
                body = {**payload, "contents": req_contents, "generationConfig": gen_cfg}
                try:
                    resp = await client.post(url, headers=headers, json=body)
                    if resp.status_code == 400 and "thinkingConfig" in gen_cfg:
                        body = {
                            **payload,
                            "contents": req_contents,
                            "generationConfig": {"maxOutputTokens": 1024, "temperature": 0.4},
                        }
                        resp = await client.post(url, headers=headers, json=body)
                    if resp.status_code == 429:
                        logger.warning("Gemini model %s hit 429 rate limit, retrying after 1.5s", m)
                        await asyncio.sleep(1.5)
                        resp = await client.post(url, headers=headers, json=body)
                    if resp.status_code in (400, 404, 429, 503) and idx < len(models_to_try) - 1:
                        logger.warning("Gemini model %s returned %s, trying fallback", m, resp.status_code)
                        continue
                    resp.raise_for_status()
                    active_model = m
                    return resp.json()
                except Exception as exc:
                    last_exc = exc
                    if idx < len(models_to_try) - 1:
                        logger.warning("Gemini model %s failed (%s), trying fallback", m, type(exc).__name__)
                        continue
            assert last_exc is not None
            raise last_exc

        try:
            for _ in range(4):
                data = await _post_gemini(
                    {
                        "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
                        "contents": contents,
                        "tools": tools_payload,
                    }
                )
                candidate = data.get("candidates", [{}])[0]
                content = candidate.get("content", {})
                parts = content.get("parts", [])
                contents.append({"role": "model", "parts": parts})

                fn_calls = [p["functionCall"] for p in parts if "functionCall" in p]
                if not fn_calls:
                    text_parts = [p.get("text", "") for p in parts if "text" in p]
                    return "\n".join(text_parts).strip() or "I couldn't generate a response."

                fn_responses = []
                for call in fn_calls:
                    fname = call["name"]
                    fargs = call.get("args", {})
                    result, summary = _execute_tool(db, fname, fargs, cited_map)
                    last_tool_name = fname
                    last_tool_result = result
                    traces.append(AssistantToolTrace(tool=fname, arguments=fargs, summary=summary))
                    fn_responses.append(
                        {"functionResponse": {"name": fname, "response": {"result": result}}}
                    )
                contents.append({"role": "user", "parts": fn_responses})
        except Exception as exc:
            logger.warning("Gemini request failed (%s); falling back to grounded PitchIQ tools.", type(exc).__name__)
            if last_tool_name:
                return _format_grounded_reply(req.message, last_tool_name, last_tool_result)
            return _local_grounded_fallback(db, req.message, traces, cited_map)

    if last_tool_name:
        return _format_grounded_reply(req.message, last_tool_name, last_tool_result)
    return "Reached maximum tool iterations. Please refine your cricket analytics question."


async def _chat_anthropic(
    db: Session,
    req: AssistantChatRequest,
    traces: List[AssistantToolTrace],
    cited_map: Dict[int, PlayerSummary],
) -> str:
    model = settings.llm_model or "claude-opus-5-5"
    url = "https://api.anthropic.com/v1/messages"
    headers = {
        "x-api-key": settings.effective_llm_api_key,
        "anthropic-version": "2023-06-01",
        "content-type": "application/json",
    }
    tools = [
        {"name": t["name"], "description": t["description"], "input_schema": t["parameters"]}
        for t in TOOL_SPECS
    ]
    messages: List[Dict[str, Any]] = [
        {"role": m.role, "content": m.content} for m in req.history[-8:]
    ]
    messages.append({"role": "user", "content": req.message})

    async with httpx.AsyncClient(timeout=120.0) as client:
        for _ in range(4):
            body = {
                "model": model,
                # Thinking is always on for current Claude models and counts toward
                # max_tokens, so leave enough room for reasoning plus the answer.
                "max_tokens": 16000,
                "system": SYSTEM_PROMPT,
                "tools": tools,
                "messages": messages,
            }
            resp = await client.post(url, headers=headers, json=body)
            resp.raise_for_status()
            data = resp.json()
            blocks = data.get("content", [])
            if data.get("stop_reason") == "refusal":
                return "I can't help with that request. Try asking about players, roles or squads."
            # Append the full content (including any thinking blocks) unchanged.
            messages.append({"role": "assistant", "content": blocks})

            tool_uses = [b for b in blocks if b.get("type") == "tool_use"]
            if not tool_uses:
                texts = [b.get("text", "") for b in blocks if b.get("type") == "text"]
                return "\n".join(texts).strip() or "I couldn't generate a response."

            tool_results = []
            for tu in tool_uses:
                fname = tu["name"]
                fargs = tu.get("input", {})
                result, summary = _execute_tool(db, fname, fargs, cited_map)
                traces.append(AssistantToolTrace(tool=fname, arguments=fargs, summary=summary))
                tool_results.append(
                    {
                        "type": "tool_result",
                        "tool_use_id": tu["id"],
                        "content": json.dumps(result),
                    }
                )
            messages.append({"role": "user", "content": tool_results})

    return "Reached maximum tool iterations. Please refine your cricket analytics question."


async def _chat_openai(
    db: Session,
    req: AssistantChatRequest,
    traces: List[AssistantToolTrace],
    cited_map: Dict[int, PlayerSummary],
) -> str:
    model = settings.llm_model or "gpt-4o-mini"
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.effective_llm_api_key}",
        "Content-Type": "application/json",
    }
    tools = [
        {"type": "function", "function": t}
        for t in TOOL_SPECS
    ]
    messages: List[Dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    for m in req.history[-8:]:
        messages.append({"role": m.role, "content": m.content})
    messages.append({"role": "user", "content": req.message})

    async with httpx.AsyncClient(timeout=120.0) as client:
        for _ in range(4):
            resp = await client.post(url, headers=headers, json={"model": model, "messages": messages, "tools": tools})
            resp.raise_for_status()
            msg = resp.json()["choices"][0]["message"]
            messages.append(msg)
            tool_calls = msg.get("tool_calls") or []
            if not tool_calls:
                return (msg.get("content") or "").strip() or "I couldn't generate a response."

            for tc in tool_calls:
                fname = tc["function"]["name"]
                fargs = json.loads(tc["function"].get("arguments") or "{}")
                result, summary = _execute_tool(db, fname, fargs, cited_map)
                traces.append(AssistantToolTrace(tool=fname, arguments=fargs, summary=summary))
                messages.append(
                    {
                        "role": "tool",
                        "tool_call_id": tc["id"],
                        "content": json.dumps(result),
                    }
                )

    return "Reached maximum tool iterations. Please refine your cricket analytics question."


async def run_assistant_chat(db: Session, req: AssistantChatRequest) -> AssistantChatResponse:
    if not settings.assistant_enabled:
        raise RuntimeError("Cricket Assistant is disabled because LLM_API_KEY is not configured.")

    traces: List[AssistantToolTrace] = []
    cited_map: Dict[int, PlayerSummary] = {}

    provider = settings.effective_llm_provider
    if provider == "anthropic":
        reply = await _chat_anthropic(db, req, traces, cited_map)
    elif provider == "openai":
        reply = await _chat_openai(db, req, traces, cited_map)
    else:
        reply = await _chat_gemini(db, req, traces, cited_map)

    return AssistantChatResponse(
        reply=reply,
        tools_used=traces,
        cited_players=list(cited_map.values())[:10],
    )
