"""Add real players from the cricketdata R package (ESPNcricinfo + Cricsheet, GPL-3)
to the Sportmonks player table, in the same 16-column schema.

Source: https://github.com/robjhyndman/cricketdata  (data/player_meta.rda)
Only players that have a playing_role are kept (the model needs a label), and players
that are already in players_data_with_all_info.csv are dropped (same DOB + same name).
No stats are invented: every value comes from the source or is left blank.

Usage:
    pip install pyreadr pandas
    python ml/build_extra_players.py --meta data/raw/player_meta.rda \
        --players data/players_data_with_all_info.csv --out-dir data
"""
import argparse
import re
import unicodedata

import pandas as pd
import pyreadr

ROLE_MAP = {  # cricinfo playing_role -> the 4 classes the model predicts
    "Bowler": "Bowler",
    "Allrounder": "Allrounder", "Bowling Allrounder": "Allrounder", "Batting Allrounder": "Allrounder",
    "Batter": "Batsman", "Opening Batter": "Batsman", "Top order Batter": "Batsman", "Middle order Batter": "Batsman",
    "Wicketkeeper": "Wicketkeeper", "Wicketkeeper Batter": "Wicketkeeper",
}
# cricinfo bowling style -> the Sportmonks vocabulary used in the original CSV.
# Sportmonks has no separate "medium" level, so medium / medium-fast go to fast-medium.
BOWL_MAP = {
    "right arm medium": "right-arm-fast-medium", "right arm medium fast": "right-arm-fast-medium",
    "right arm fast medium": "right-arm-fast-medium", "right arm slow medium": "right-arm-fast-medium",
    "right arm fast": "right-arm-fast", "right arm offbreak": "right-arm-offbreak",
    "slow left arm orthodox": "slow-left-arm-orthodox",
    "left arm medium": "left-arm-fast-medium", "left arm medium fast": "left-arm-fast-medium",
    "left arm fast medium": "left-arm-fast-medium", "left arm slow medium": "left-arm-fast-medium",
    "left arm fast": "left-arm-fast", "legbreak": "legbreak", "legbreak googly": "legbreak-googly",
    "left arm wrist spin": "left-arm-chinaman",
    # ambiguous ("right arm bowler", "right arm slow", ...) are left blank on purpose
}
BAT_MAP = {"right hand bat": "right-hand-bat", "left hand bat": "left-hand-bat"}
COUNTRY_ALIASES = {"Ireland": "Republic of Ireland", "United States of America": "USA", "Eswatini": "Swaziland"}
NEW_COUNTRY_CONTINENT = {  # countries missing from the Sportmonks file
    **dict.fromkeys(["Argentina", "Brazil", "Chile", "Suriname"], (7, "South America")),
    **dict.fromkeys(["Belize", "Costa Rica", "Mexico", "Panama"], (6, "North America")),
    **dict.fromkeys(["Botswana", "Cameroon", "Egypt", "Gambia", "Ghana", "Ivory Coast", "Lesotho", "Mali",
                     "Mozambique", "Seychelles", "Sierra Leone", "St Helena", "Tanzania"], (3, "Africa")),
    **dict.fromkeys(["Cambodia", "China", "Mongolia", "Myanmar", "South Korea", "Israel"], (2, "Asia")),
    "Fiji": (4, "Oceania"),
}
PLACEHOLDER_IMG = "https://cdn.sportmonks.com/images/cricket/placeholder.png"


def norm(s):
    s = unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z ]", "", s).split()


def style(series, mapping):
    s = series.fillna("").str.split(",").str[0].str.strip().str.lower().str.replace("-", " ")
    return s.map(mapping)


def main(a):
    meta = list(pyreadr.read_r(a.meta).values())[0]
    old = pd.read_csv(a.players)
    meta = meta[meta["playing_role"].isin(ROLE_MAP) & (meta["country"] != "TBA")].copy()

    # ---- drop players already in the original file (same DOB and matching name) ----
    old_dob = pd.to_datetime(old["dateofbirth"], format="%d-%m-%Y", errors="coerce").dt.strftime("%Y-%m-%d")
    keys = set()
    for full, first, last, d in zip(old["fullname"], old["firstname"], old["lastname"], old_dob):
        f, l = norm(first), norm(last)
        if l:
            keys.add((d, l[-1], (f[0][0] if f else "")))
        keys.add((d, " ".join(norm(full))))
    # Sportmonks often stores a 1-January placeholder DOB, so a same full name in the same
    # country also counts as a duplicate (conservative: may drop a few real namesakes)
    name_country = set(zip(old["fullname"].map(lambda x: " ".join(norm(x))), old["country_name"]))
    def seen(r):
        d = str(r["dob"])[:10]
        if (" ".join(norm(r["full_name"])), COUNTRY_ALIASES.get(r["country"], r["country"])) in name_country:
            return True
        if " ".join(norm(r["full_name"])) and (d, " ".join(norm(r["full_name"]))) in keys:
            return True
        n = norm(r["unique_name"])
        return bool(n) and (d, n[-1], n[0][0]) in keys
    dup = meta.apply(seen, axis=1)
    meta = meta[~dup]

    # ---- country / continent ids ----
    cmap = old.drop_duplicates("country_name").set_index("country_name")[
        ["country_id", "continent_id", "continent_name", "country_image_path"]]
    country = meta["country"].replace(COUNTRY_ALIASES)
    next_cid = 990000001
    for c in sorted(set(country) - set(cmap.index)):
        cont_id, cont = NEW_COUNTRY_CONTINENT[c]
        cmap.loc[c] = [next_cid, cont_id, cont, ""]
        next_cid += 1

    name = meta["full_name"].fillna(meta["unique_name"])
    parts = name.str.strip().str.rsplit(" ", n=1)
    dob = pd.to_datetime(meta["dob"], errors="coerce")
    out = pd.DataFrame({
        "id": range(int(old["id"].max()) + 1, int(old["id"].max()) + 1 + len(meta)),
        "firstname": parts.str[0],
        "lastname": parts.str[1].fillna(""),
        "fullname": name,
        "image_path": PLACEHOLDER_IMG,                  # source has no photos
        "dateofbirth": dob.dt.strftime("%d-%m-%Y"),
        "gender": pd.NA,                                # source does not record gender
        "battingstyle": style(meta["batting_style"], BAT_MAP),
        "bowlingstyle": style(meta["bowling_style"], BOWL_MAP),
        "position": meta["playing_role"].map(ROLE_MAP),
        "updated_at": a.snapshot,
        "continent_id": country.map(cmap["continent_id"]).astype(int).values,
        "continent_name": country.map(cmap["continent_name"]).values,
        "country_id": country.map(cmap["country_id"]).astype(int).values,
        "country_name": country.values,
        "country_image_path": country.map(cmap["country_image_path"]).values,
        "source": "cricketdata/cricinfo",
        "cricinfo_id": meta["cricinfo_id"].values,
        "raw_playing_role": meta["playing_role"].values,
    })
    out.to_csv(f"{a.out_dir}/players_extra_cricinfo.csv", index=False)
    combined = pd.concat([old.assign(source="sportmonks"), out], ignore_index=True)
    combined.to_csv(f"{a.out_dir}/players_combined.csv", index=False)
    print(f"source rows with a role: {len(meta) + dup.sum()} | already in original: {dup.sum()} | new: {len(out)}")
    print(out["position"].value_counts().to_string())
    print(f"combined: {len(combined)} players, {combined['country_name'].nunique()} countries")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--meta", default="data/raw/player_meta.rda")
    p.add_argument("--players", default="data/players_data_with_all_info.csv")
    p.add_argument("--out-dir", default="data")
    p.add_argument("--snapshot", default="2026-11-22T00:00:00.000000Z", help="date of the cricketdata snapshot")
    main(p.parse_args())
