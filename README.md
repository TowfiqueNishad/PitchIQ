# PitchIQ — Cricket Role Analytics & Squad Intelligence

PitchIQ is a production-ready, mobile-first web app and installable PWA built around the CSE422 Cricket Position Prediction ML project (`CatBoost`, depth 6 + SMOTE).

> **Data & Model Honesty:** The dataset contains **no match statistics** (no runs, batting averages, strike rates, or wickets). Players are described strictly by profile attributes (batting style, bowling style, age/DOB, gender, country/continent, photo flag, record year). The shipped CatBoost classifier achieves **39.23% test accuracy** across 4 roles (vs. 32.86% majority baseline, 25% random) and **0.6605 macro ROC AUC** (0.7596 for Wicketkeepers; 0.698 macro ROC AUC on 1,724 unseen ESPNcricinfo players).

---

## Features

- **Role Predictor + Batch CSV (`/predict`)**: Single-profile prediction or existing-player auto-fill with animated confidence gauge, 4-class probability bars, CatBoost **TreeSHAP** "Why" feature contributions, and batch CSV upload (up to 1,000 rows).
- **19,109-Player Explorer (`/players`, `/players/[id]`)**: Search, filter (country, role, batting/bowling style, source `sportmonks` / `cricinfo`, age), sort, paginate, view Radar Charts + KMeans cluster + nearest-neighbour pro lookalikes, and export a **Shareable Player Card PNG**.
- **Player Compare (`/compare`)**: Side-by-side comparison of 2–3 players with overlaid Radar Charts.
- **Squad Builder XI (`/squad`)**: Drag-and-drop Playing XI on an interactive stadium pitch graphic, one-click country presets, live role-balance meter (0–100), pace/spin & left/right mix, weaknesses, and dataset replacement suggestions.
- **Talent Scout (`/scout`)**: Amateur cricketers enter their profile to discover their best-fit role and closest pro lookalikes.
- **Model & Dataset Insights (`/insights`)**: Interactive Recharts dashboards + all 12 notebook classifiers from `notebook/figures/results.json` + zoomable notebook figure gallery.
- **Grounded Cricket Assistant (`/assistant`)**: Optional LLM chat (`gemini`, `anthropic`, or `openai`) using strict tool calling (`search_players`, `predict_role`, `similar_players`, `analyze_squad`). Gracefully hides itself when `LLM_API_KEY` is unset.
- **Developer API Docs (`/api-docs` & `/docs`)**: Versioned `/api/v1` REST API with Swagger UI, `slowapi` rate limiting, and optional `X-API-Key` auth.
- **Extras**: Installable PWA (`manifest.json` + service worker), Dark/Light stadium theme toggle, English / বাংলা (`EN`/`BN`) language toggle, initials avatar fallback for placeholder photos.

---

## Monorepo Layout

```text
PitchIQ/
├── ml/
│   ├── pipeline.py              # Exact notebook build_features(), CatBoost, TreeSHAP, NN & KMeans
│   ├── train_export.py          # Retrains & parity-checks against notebook/figures/results.json
│   ├── test_parity.py           # Pytest parity check (accuracy 0.3923, ROC AUC 0.6605)
│   └── artifacts/               # model.joblib, label_encoder.joblib, feature_config.json, metrics.json
├── backend/
│   ├── main.py                  # FastAPI app (/api/v1, /docs, /figures, CORS, slowapi, API key)
│   ├── services.py              # Shared search, predict, compare, squad analyze, insights services
│   ├── assistant.py             # Grounded LLM tool-calling assistant (Gemini/Anthropic/OpenAI)
│   ├── models.py / schemas.py   # SQLAlchemy ORM (SQLite/Postgres) & Pydantic v2 schemas
│   ├── seed.py                  # Loads 19,109 players & 78 teams + precomputed ML predictions
│   ├── tests/test_api.py        # Full endpoint pytest suite
│   └── Dockerfile
├── frontend/                    # Next.js 14 (App Router) + TypeScript + Tailwind + Framer Motion + Recharts
├── data/                        # players_data_with_all_info.csv, players_combined.csv, teams.csv
├── notebook/                    # CSE422_Cricket_Position_Prediction.ipynb + figures/
├── docker-compose.yml
└── .env.example
```

---

## Local Development Setup

### 1. Python Environment & ML Parity Check
```bash
python -m venv .venv
# Windows PowerShell:
.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
pip install -r backend/requirements.txt

# Verify exact parity with the notebook
python ml/train_export.py
```

### 2. Seed Database & Run Backend (Port 8000)
```bash
# Loads all 19,109 players & 78 teams into backend/pitchiq.db
python -m backend.seed

# Run all ML parity + API endpoint tests
python -m pytest -v

# Start FastAPI server
uvicorn backend.main:app --reload --port 8000
```
Interactive Swagger docs will be live at `http://localhost:8000/docs`.

### 3. Run Frontend (Port 3000)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

### 4. Enable the AI Cricket Assistant (Optional)
Copy `.env.example` to `backend/.env` and set:
```env
LLM_PROVIDER=gemini   # or anthropic | openai
LLM_API_KEY=your-api-key-here
```
Restart Uvicorn — the **Assistant** tab appears automatically in navigation.

---

## Docker Compose (Full Stack)
```bash
cp .env.example .env
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API & Swagger: `http://localhost:8000/docs`

---

## Production Deployment

### Backend on Render (Free Tier via `render.yaml`)
1. Go to [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** and connect your GitHub repository (`TowfiqueNishad/PitchIQ`).
2. Render automatically reads [render.yaml](render.yaml), installs dependencies, seeds the SQLite database on build (`python -m backend.seed --force`), and starts `uvicorn backend.main:app --host 0.0.0.0 --port $PORT --proxy-headers`.
3. Set environment variables in Render:
   - `ALLOWED_ORIGINS`: Your live Vercel URL (e.g. `https://pitchiq.vercel.app`).
   - `GEMINI_API_KEY` or `ANTHROPIC_API_KEY` (optional, backend-only — enables the Cricket Assistant).
   - `PITCHIQ_API_KEY` (optional, if you want key-protected endpoints).
4. Verify `https://<your-render-service>.onrender.com/health` and `/docs`.

### Frontend on Vercel
1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Add environment variable:
   - `NEXT_PUBLIC_API_URL=https://<your-backend-host>/api/v1`
3. Deploy — Vercel automatically serves the Next.js 14 App Router build and PWA assets (`manifest.json`, `sw.js`).

---

## Floodlit Neon Design System

PitchIQ's frontend uses the **Floodlit Neon** design system (night-final cricket stadium meets futuristic AI HUD):

- **Color Tokens (`frontend/tailwind.config.ts`, `frontend/src/app/globals.css`)**:
  - Background Void `#05070A`, Pitch Green `#0B3D2E`, Primary Neon Green `#39FF88`, Electric Cyan `#00E5FF`, Floodlight White `#F5F7FA`, Cricket-Ball Red `#E10600`.
- **Typography**: Self-hosted **Orbitron** & **Rajdhani** (headings, HUD telemetry, scoreboard numbers) and **Inter** (body copy) via `@fontsource/*` (SIL OFL 1.1 — see `CREDITS.md`).
- **Reusable Micro-Interaction Primitives (`frontend/src/components/ui/`)**:
  - `MagneticButton`: magnetic cursor pull, press scale `0.95`, click neon ripple, `navigator.vibrate(10)` haptic feedback, animated conic-gradient hover border, and spinning cricket-ball loader + shockwave CTA mode.
  - `NeonCard`: 3D tilt with moving neon glare (`react-parallax-tilt`), glassmorphism, HUD corner brackets, and tap-to-flip stats on mobile.
  - `ScoreNumber`: viewport-triggered scoreboard count-up animation.
  - `HudPanel`: glassmorphism HUD container with scanline overlay, corner brackets, and animated data-line header.
- **Performance & Accessibility**:
  - Automatic low-end / mobile device detection dials down tsParticles, caps Three.js DPR at `1.5`, and swaps heavy WebGL scenes for lightweight interactive fallbacks.
  - Lazy-loaded 3D Cricket Ball (`@react-three/fiber`) and 3D Global Map (`react-globe.gl`) via `next/dynamic(..., { ssr: false })`.
  - Full `prefers-reduced-motion` support + manual **"Reduce Effects"** toggle and **Sound SFX** toggle (muted by default) in the navbar, 44px minimum tap targets, WCAG AA contrast, and neon keyboard focus rings.
