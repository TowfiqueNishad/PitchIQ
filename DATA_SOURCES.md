# Data sources

| File | Rows | Source |
|---|---|---|
| `data/players_data_with_all_info.csv` | 17,385 | Original course dataset (Sportmonks cricket API). Unchanged. |
| `data/teams.csv` | 78 | Original course dataset. Unchanged. |
| `data/players_extra_cricinfo.csv` | 1,724 | New. Real players from the [cricketdata](https://github.com/robjhyndman/cricketdata) R package (`player_meta`, ESPNcricinfo + Cricsheet, GPL-3), snapshot of 22 Nov 2026. |
| `data/players_combined.csv` | 19,109 | The two player files together, with a `source` column. |
| `data/raw/player_meta.rda` | 16,101 | The untouched download, so the extra file can be rebuilt with `python ml/build_extra_players.py`. |

## How the extra players were made
1. Kept only the 4,836 cricketdata players that have a playing role (the model needs a label).
2. Dropped 3,112 who are already in the original file (same date of birth and name, or same full name and country).
3. Mapped values to the original file's vocabulary:
   - Role: Batter / Opening / Top order / Middle order Batter → Batsman; Allrounder, Batting / Bowling Allrounder → Allrounder; Wicketkeeper, Wicketkeeper Batter → Wicketkeeper; Bowler → Bowler.
   - Bowling: Sportmonks has no "medium" level, so right-arm medium / medium-fast / fast-medium → `right-arm-fast-medium` (same for left arm); left-arm wrist spin → `left-arm-chinaman`. Vague styles ("Right arm Bowler", "Right arm Slow") are left blank. For two styles, the first is used.
   - Countries: Ireland → Republic of Ireland, United States of America → USA, Eswatini → Swaziland. 14 countries that were not in the original get new ids starting at 990000001.

Nothing is invented. Values the source doesn't have are left blank.

## Known limits of the extra rows
- **No gender.** The `gender` column is blank, so the model's `female` feature reads 0 for them.
- **No photos.** `image_path` is the Sportmonks placeholder, so `has_photo` = 0.
- **`updated_at` is the snapshot date (2026)**, while the original rows are 2018 to 2023. The notebook uses `updated_year` as a feature, so these rows would be easy to tell apart if you retrain on the combined file.

Because of these three, the shipped model is still trained on the original file only. Scored on the 1,724 new players as an outside test, it gets accuracy 0.375 and macro ROC AUC 0.698 (notebook test set: 0.392 and 0.661), so it holds up on real players it never saw.
