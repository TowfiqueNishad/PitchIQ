"""End-to-end pytest suite covering every PitchIQ /api/v1 endpoint."""
from __future__ import annotations

import io
from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient

from backend.main import app
from backend.schemas import AssistantChatResponse, AssistantToolTrace


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def test_health(client: TestClient):
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["players_count"] >= 19000
    assert data["teams_count"] >= 70
    assert data["model_loaded"] is True


def test_players_list_and_filters(client: TestClient):
    r = client.get("/api/v1/players?country=Bangladesh&role=Bowler&page=1&page_size=10")
    assert r.status_code == 200
    data = r.json()
    assert data["total"] > 0
    assert len(data["items"]) <= 10
    assert all(p["country_name"] == "Bangladesh" and p["position"] == "Bowler" for p in data["items"])

    rf = client.get("/api/v1/players/filters")
    assert rf.status_code == 200
    f = rf.json()
    assert "Bangladesh" in f["countries"]
    assert "sportmonks" in f["sources"]
    assert any("cricinfo" in s for s in f["sources"])


def test_player_detail_and_404(client: TestClient):
    listing = client.get("/api/v1/players?page_size=1").json()
    pid = listing["items"][0]["id"]

    r = client.get(f"/api/v1/players/{pid}")
    assert r.status_code == 200
    d = r.json()
    assert d["id"] == pid
    assert d["predicted_role"] in ["Allrounder", "Batsman", "Bowler", "Wicketkeeper"]
    assert len(d["top_features"]) > 0
    assert len(d["probabilities"]) == 4

    r404 = client.get("/api/v1/players/999999999")
    assert r404.status_code == 404


def test_similar_players(client: TestClient):
    listing = client.get("/api/v1/players?page_size=1").json()
    pid = listing["items"][0]["id"]

    r = client.get(f"/api/v1/players/{pid}/similar?k=5")
    assert r.status_code == 200
    d = r.json()
    assert d["player_id"] == pid
    assert d["cluster_id"] in (0, 1, 2)
    assert len(d["similar_players"]) == 5
    assert all(item["player"]["id"] != pid for item in d["similar_players"])


def test_predict_single_and_talent_scout(client: TestClient):
    payload = {
        "battingstyle": "left-hand-bat",
        "bowlingstyle": "slow-left-arm-orthodox",
        "age": 22,
        "gender": "m",
        "country_name": "Bangladesh",
        "include_similar": True,
        "similar_k": 5,
    }
    r = client.post("/api/v1/predict", json=payload)
    assert r.status_code == 200
    d = r.json()
    assert d["predicted_role"] in ["Allrounder", "Batsman", "Bowler", "Wicketkeeper"]
    assert 0.0 < d["confidence"] <= 1.0
    assert len(d["top_features"]) == 8
    assert len(d["similar_players"]) == 5


def test_predict_batch_csv(client: TestClient):
    csv_content = (
        "fullname,dateofbirth,gender,battingstyle,bowlingstyle,country_name,continent_name\n"
        "Test Batter,10-05-1998,m,right-hand-bat,,India,Asia\n"
        "Test Spinner,15-03-2001,m,left-hand-bat,slow-left-arm-orthodox,Bangladesh,Asia\n"
    )
    files = {"file": ("sample.csv", io.BytesIO(csv_content.encode("utf-8")), "text/csv")}
    r = client.post("/api/v1/predict/batch", files=files)
    assert r.status_code == 200
    d = r.json()
    assert d["count"] == 2
    assert len(d["predictions"]) == 2
    assert d["predictions"][0]["fullname"] == "Test Batter"


def test_compare(client: TestClient):
    items = client.get("/api/v1/players?page_size=3").json()["items"]
    ids = [p["id"] for p in items]
    r = client.post("/api/v1/compare", json={"player_ids": ids})
    assert r.status_code == 200
    d = r.json()
    assert len(d["players"]) == 3
    assert len(d["radar_data"]) == 6


def test_squad_analyze(client: TestClient):
    items = client.get("/api/v1/players?country=Pakistan&page_size=11").json()["items"]
    ids = [p["id"] for p in items]
    r = client.post("/api/v1/squad/analyze", json={"player_ids": ids})
    assert r.status_code == 200
    d = r.json()
    assert 10 <= d["balance_score"] <= 100
    assert sum(d["role_counts"].values()) == 11
    assert "pace" in d["bowling_mix"]

    # Reject wrong squad size
    bad = client.post("/api/v1/squad/analyze", json={"player_ids": ids[:5]})
    assert bad.status_code == 422


def test_teams(client: TestClient):
    r = client.get("/api/v1/teams?national_only=true")
    assert r.status_code == 200
    teams = r.json()
    assert len(teams) > 10

    tid = teams[0]["id"]
    rd = client.get(f"/api/v1/teams/{tid}")
    assert rd.status_code == 200
    assert rd.json()["id"] == tid


def test_insights(client: TestClient):
    r = client.get("/api/v1/insights")
    assert r.status_code == 200
    d = r.json()
    assert d["summary"]["total_players"] >= 19000
    assert len(d["model_comparison"]) >= 12
    assert len(d["figures"]) > 0


def test_assistant_status_and_chat(client: TestClient):
    rs = client.get("/api/v1/assistant/status")
    assert rs.status_code == 200
    status_data = rs.json()
    assert "enabled" in status_data

    # When disabled, returns 503
    if not status_data["enabled"]:
        rc = client.post("/api/v1/assistant/chat", json={"message": "Who is a good spinner from Bangladesh?"})
        assert rc.status_code == 503

    # Mock enabled + LLM response
    mock_resp = AssistantChatResponse(
        reply="Shakib Al Hasan is a left-arm orthodox option.",
        tools_used=[AssistantToolTrace(tool="search_players", arguments={"country": "Bangladesh"}, summary="Found 5")],
        cited_players=[],
    )
    with patch("backend.main.settings.llm_api_key", "test-key"), patch(
        "backend.main.run_assistant_chat", new=AsyncMock(return_value=mock_resp)
    ):
        rc2 = client.post("/api/v1/assistant/chat", json={"message": "Test question"})
        assert rc2.status_code == 200
        assert "Shakib" in rc2.json()["reply"]
