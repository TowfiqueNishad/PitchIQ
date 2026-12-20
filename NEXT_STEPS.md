# What to do next

## 1. Check the folder runs on your machine (10 minutes)
```bash
cd PitchIQ
python -m venv .venv && source .venv/bin/activate      # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python ml/train_export.py
```
You should see the same four numbers twice ("this run" and "notebook"). If you do, the saved model matches your notebook.

## 2. Start the build in Antigravity
1. Open Antigravity and open this `PitchIQ` folder as the workspace (File → Open Folder), so the agent can see every file.
2. Start a new agent task and paste everything under the line in `PROMPT.md`.
3. Let it do **phase 1 only** first (ML pipeline + parity test). Check it reports the same scores as `ml/artifacts/metrics.json`, then tell it to continue to phase 2.
4. Review each phase before saying "continue". Ask it to run the tests and show you the app in the browser at the end of phases 3 and 4.

## 3. Get an API key for the Cricket Assistant
The assistant needs an LLM key in `backend/.env` (Claude from console.anthropic.com, or Gemini from aistudio.google.com). Never commit `.env` to GitHub. Without a key the rest of the app still works and the chat page hides itself.

## 4. Put it online
1. Push the folder to a new GitHub repository (it's small enough; the largest file is ~4 MB).
2. Deploy the backend on Render or Railway and the frontend on Vercel, following the README the agent writes in phase 5.
3. Set the frontend's API URL and the backend's CORS origin to each other's live addresses.

## 5. Before your viva or demo
- Be ready to say the model is ~39% accurate on 4 roles (random guessing is 25%, always-"Bowler" is 33%). The data has no runs or wickets, only profiles, so modest accuracy is expected. Wicketkeepers are the easiest role to spot (ROC AUC ≈ 0.76).
- New: on 1,724 real ESPNcricinfo players the model never saw, it scored macro ROC AUC 0.698, a good "it generalises" talking point (see `DATA_SOURCES.md`).
- Keep `players_combined.csv` for the app's player explorer. Only retrain on it if your instructor is fine with mixing sources, and drop `updated_year` and `has_photo` first, because the new rows differ on those by construction.

## Optional upgrades later
- Real batting and bowling stats (runs, average, strike rate, wickets, economy) would raise accuracy a lot. Cricsheet ball-by-ball data can give them, matched to players through `cricinfo_id`. That needs a new feature set and retraining, so treat it as version 2.
