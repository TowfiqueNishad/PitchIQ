# Prompt for Antigravity

Upload this whole `PitchIQ` folder, then paste everything below the line into Antigravity.

---

You are a senior full-stack engineer. Build "PitchIQ", a production-quality, end-to-end cricket analytics web app (website + installable PWA) around my existing ML project, which is in this folder. It must work beautifully on both phone and PC.

## What is already in this folder (read these first)
- `notebook/CSE422_Cricket_Position_Prediction.ipynb`: my notebook. It trains 12 classifiers that predict a player's playing role (Allrounder, Batsman, Bowler, Wicketkeeper) from their profile, and also runs KMeans/GMM/hierarchical clustering and PCA. `notebook/figures/results.json` and `model_results.csv` hold all its metrics.
- `ml/train_export.py`: the notebook's exact preprocessing (`build_features()`) and best model (CatBoost, depth 6, with SMOTE). Its test scores match the notebook exactly (accuracy 0.3923, macro ROC AUC 0.6605).
- `ml/artifacts/model.joblib`: the trained full pipeline (median imputer + StandardScaler + OneHotEncoder → SMOTE → CatBoost). Call `predict_proba` on a DataFrame of the 20 features. `label_encoder.joblib` maps class indices to names. `feature_config.json` lists the features, the country sizes and team sets needed to build features for a new player.
- `data/players_data_with_all_info.csv`: the original 17,385 players (Sportmonks). `data/players_extra_cricinfo.csv`: 1,724 extra real players from ESPNcricinfo (via the cricketdata package), same columns plus `source`, `cricinfo_id`, `raw_playing_role`. `data/players_combined.csv`: both together (19,109 players, 104 countries). `data/teams.csv`: teams. See `DATA_SOURCES.md`.

IMPORTANT about the data: there are NO match statistics (no runs, averages or wickets). A player is described only by batting style, bowling style, date of birth (age), gender, country/continent, photo flag and record date. All "stats" in this app means these profile attributes. Never invent features the model wasn't trained on. Reuse `build_features()` from `ml/train_export.py` (move it into `ml/pipeline.py`) and keep a parity test that loads `model.joblib` and reproduces the notebook's test scores. Load `players_combined.csv` into the database so the explorer has all 19,109 players; the model stays trained on the original CSV unless I say otherwise.

## Tech stack
- Backend: Python 3.11, FastAPI, Pydantic v2, SQLAlchemy, SQLite for development (Postgres-ready via an env var), Uvicorn.
- Frontend: Next.js 14 (App Router) + TypeScript + Tailwind CSS + Framer Motion + Recharts. PWA enabled.
- Monorepo: /backend, /frontend, /ml (already started), /data (already there), docker-compose.yml, README.md, .env.example.

## Backend API (REST, versioned under /api/v1, auto docs at /docs)
- GET  /players: search, filter (country, role, age range, batting/bowling style, source), sort and paginate.
- GET  /players/{id}: full profile plus predicted role, per-class probabilities, confidence and top contributing features.
- POST /predict: takes a raw profile (batting style, bowling style, date of birth or age, gender, country) and returns role, per-class probabilities and an explanation (SHAP for CatBoost, or the model's feature importances).
- POST /predict/batch: CSV upload in the players CSV schema, returns predictions for every row.
- GET  /players/{id}/similar?k=5: nearest neighbours in the model's preprocessed feature space, plus the player's KMeans cluster.
- POST /compare: 2 to 3 player ids, returns side-by-side profiles and radar-chart data (the 4 role probabilities plus age and style flags).
- POST /squad/analyze: 11 player ids, returns role balance (e.g. 4 batsmen, 1 keeper, 2 allrounders, 4 bowlers), pace/spin and left/right mix, weaknesses and replacement suggestions from the dataset.
- GET  /teams, GET /teams/{id}
- GET  /insights: aggregated data for the charts (roles by country, age distribution, bowling styles, model metrics from results.json).
- POST /assistant/chat: the AI assistant (see below).
- GET  /health
Include input validation, clear error messages, CORS, rate limiting (slowapi), optional API-key auth for public use, a seed script that loads the CSVs into the DB, and pytest tests for every endpoint.

## AI assistant
Integrate an LLM (provider and key set in .env) as a "Cricket Assistant" chat. Use tool/function calling so the LLM can only fetch facts through my own endpoints (search_players, predict_role, similar_players, analyze_squad). It must answer questions like "Who could replace an injured left-arm spinner from Bangladesh?" or "Is this XI balanced?" and cite the players and numbers it used. If no key is set, hide the chat gracefully.

## Frontend pages
1. Home: hero with search, quick stats, feature cards.
2. Role Predictor: a profile form (or pick an existing player) and an animated result showing role, a confidence gauge, a probability bar chart and "why" feature bars. Be honest in the UI that the model is about 39% accurate on 4 classes (baseline 33%).
3. Player Explorer: filterable card grid/table and a player profile page with a radar chart and similar players.
4. Compare: side-by-side players with overlaid radar charts.
5. Squad Builder: drag-and-drop XI on a cricket field graphic, live role-balance meter, suggestions.
6. Talent Scout: an amateur enters their profile and sees their best-fit role and the pros they most resemble.
7. Insights: interactive charts plus model performance (accuracy, confusion matrix, ROC) from my results; reuse the PNGs in notebook/figures where useful.
8. Assistant: chat UI.
9. API Docs page for developers.

## Design
Cricket stadium at night: deep pitch green (#0B3D2E), floodlight white, scoreboard amber (#F5B700), cricket-ball red (#C8102E). Use scoreboard-style number cards, subtle grass/pitch textures, a spinning cricket-ball loader and smooth animations. Mobile-first: bottom tab bar on phone, sidebar on desktop. Dark/light toggle. Accessible (WCAG AA contrast, keyboard navigation). Fast (lazy-load charts, paginate data). Player photos: most are placeholders, so show initials avatars when the image is the placeholder.

## Extras
- A shareable "player card" PNG export.
- English/Bangla language toggle (i18n-ready).
- Loading, empty and error states everywhere.

## Delivery
Work in phases and verify each one before moving on: (1) ML pipeline + parity check against the notebook (run `python ml/train_export.py` and compare `ml/artifacts/metrics.json`), (2) API + tests, (3) frontend core pages, (4) squad builder + assistant, (5) polish + Docker + README with setup, screenshots and deploy steps (Render/Railway for the API, Vercel for the frontend). Write clean, typed, commented code. Ask me before changing anything about the model's behaviour.
