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
    for path in ("/health", "/api/v1/health"):
        r = client.get(path)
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


# ---------------------------------------------------------------------------
# Regression tests for the flaws found in the Dec 2026 test report
# ---------------------------------------------------------------------------


def test_insights_bowling_styles_avoid_style_key(client: TestClient):
    """A data key named `style` crashed the Insights page in Recharts (React #62)."""
    rows = client.get("/api/v1/insights").json()["bowling_styles"]
    assert rows and all("bowling_style" in r and "style" not in r for r in rows)


def test_assistant_errors_do_not_leak_secrets(client: TestClient):
    with patch("backend.main.settings.llm_api_key", "SECRET-KEY-123"), patch(
        "backend.main.run_assistant_chat",
        new=AsyncMock(side_effect=RuntimeError("400 for url 'https://x/y?key=SECRET-KEY-123'")),
    ):
        r = client.post("/api/v1/assistant/chat", json={"message": "hi"})
    assert r.status_code == 502
    assert "SECRET-KEY-123" not in r.text and "url" not in r.text.lower()


def test_predict_with_player_record_matches_profile(client: TestClient):
    """Role Predictor auto-fill must reproduce the stored profile prediction."""
    for pid in (239, 65):
        d = client.get(f"/api/v1/players/{pid}").json()
        body = {
            "country_name": d["country_name"],
            "continent_name": d["continent_name"],
            "battingstyle": d["battingstyle"],
            "bowlingstyle": d["bowlingstyle"],
            "dateofbirth": d["dateofbirth"],
            "gender": d["gender"],
            "has_photo": d["has_photo"],
            "updated_at": d["updated_at"],
        }
        p = client.post("/api/v1/predict", json=body).json()
        assert p["predicted_role"] == d["predicted_role"]
        for role, prob in d["probabilities"].items():
            assert abs(p["probabilities"][role] - prob) < 1e-3


@pytest.mark.parametrize(
    "body",
    [
        {"country_name": "Narnia"},
        {"country_name": "India", "battingstyle": "banana"},
        {"country_name": "India", "bowlingstyle": "xyz"},
        {"country_name": "India", "dateofbirth": "2002-03-15"},
        {"country_name": "India", "dateofbirth": "15-03-2030"},
    ],
)
def test_predict_rejects_invalid_input(client: TestClient, body):
    assert client.post("/api/v1/predict", json=body).status_code == 422


def test_duplicate_ids_rejected(client: TestClient):
    assert client.post("/api/v1/squad/analyze", json={"player_ids": [239] * 11}).status_code == 422
    assert client.post("/api/v1/compare", json={"player_ids": [239, 239]}).status_code == 422


def test_compare_three_players_keyed_by_id(client: TestClient):
    r = client.post("/api/v1/compare", json={"player_ids": [239, 65, 1022]})
    assert r.status_code == 200
    for row in r.json()["radar_data"]:
        assert set(row["values"]) == {"239", "65", "1022"}


def test_batch_csv_validation(client: TestClient):
    no_country = io.BytesIO(b"foo,bar\n1,2\n")
    r = client.post("/api/v1/predict/batch", files={"file": ("x.csv", no_country, "text/csv")})
    assert r.status_code == 400

    bad_date = io.BytesIO(b"fullname,country_name,updated_at,bowlingstyle\nA,India,notadate,\n")
    r = client.post("/api/v1/predict/batch", files={"file": ("x.csv", bad_date, "text/csv")})
    assert r.status_code == 200 and r.json()["count"] == 1


def test_search_ranks_name_prefix_first_and_escapes_wildcards(client: TestClient):
    items = client.get("/api/v1/players?q=Babar&page_size=5").json()["items"]
    assert "Babar Azam" in [p["fullname"] for p in items]
    assert client.get("/api/v1/players?q=%25").json()["total"] == 0


def test_error_status_codes_on_bad_ids_and_files(client: TestClient):
    assert client.get("/api/v1/players/999999999/similar").status_code == 404
    assert client.get("/api/v1/teams/999999999").status_code == 404
    assert client.post("/api/v1/compare", json={"player_ids": [999999998, 999999999]}).status_code == 400
    assert (
        client.post("/api/v1/squad/analyze", json={"player_ids": list(range(999999900, 999999911))}).status_code
        == 400
    )
    txt = io.BytesIO(b"not a csv")
    assert client.post("/api/v1/predict/batch", files={"file": ("notes.txt", txt, "text/plain")}).status_code == 400


def test_cluster_labels_describe_clusters(client: TestClient):
    d = client.get("/api/v1/players/239/similar?k=3").json()
    assert "Profile" in d["cluster_label"] and d["cluster_label"] != "Established Cricket Nations Profile"
