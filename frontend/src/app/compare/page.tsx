"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { Plus, Search, Swords, Trophy, X, Zap } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { HudPanel } from "@/components/ui/HudPanel";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { CompareResponse, PlayerSummary } from "@/types/pitchiq";

const SERIES_COLORS = ["#39FF88", "#00E5FF", "#E10600"];

function CompareContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const { reducedMotion, playSfx } = useEffects();
  const { unlock } = useAchievements();

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [hits, setHits] = useState<PlayerSummary[]>([]);
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = searchParams.get("ids");
    if (raw) {
      const parsed = raw
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => !Number.isNaN(n) && n > 0)
        .slice(0, 3);
      if (parsed.length > 0) {
        setSelectedIds(parsed);
        return;
      }
    }
    api
      .getPlayers({ page_size: 2, sort_by: "id", sort_order: "asc" })
      .then((res) => setSelectedIds(res.items.map((p) => p.id)))
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => {
    if (selectedIds.length < 2) {
      setResult(null);
      return;
    }
    setLoading(true);
    setError(null);
    api
      .compare(selectedIds)
      .then((res) => {
        setResult(res);
        playSfx("zap");
        unlock("face_off");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Comparison failed."))
      .finally(() => setLoading(false));
  }, [selectedIds, playSfx, unlock]);

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .getPlayers({ q, page_size: 6 })
        .then((res) => setHits(res.items.filter((p) => !selectedIds.includes(p.id))))
        .catch(() => setHits([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [search, selectedIds]);

  const addPlayer = (id: number) => {
    if (selectedIds.length >= 3 || selectedIds.includes(id)) return;
    setSelectedIds((prev) => [...prev, id]);
    setSearch("");
    setHits([]);
  };

  const removePlayer = (id: number) => {
    setSelectedIds((prev) => prev.filter((x) => x !== id));
  };

  // Radar values are keyed by player id (names can repeat); prefix keeps keys non-numeric.
  const seriesKey = (id: number) => `p${id}`;
  const chartData =
    result?.radar_data.map((pt) => ({
      metric: pt.metric,
      ...Object.fromEntries(Object.entries(pt.values).map(([id, v]) => [seriesKey(Number(id)), v])),
    })) || [];

  const leftP = result?.players[0];
  const rightP = result?.players[1];
  const thirdP = result?.players[2];

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-display uppercase tracking-widest text-red-700 dark:text-rose-400">
          <Swords className="h-4 w-4" /> FACE-OFF ARENA
        </div>
        <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight mt-0.5">
          {t("compareTitle")}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t("compareSubtitle")}</p>
      </div>

      {/* Player Picker */}
      <HudPanel title="Select Challengers (2 to 3 Players)" accent="cyan">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            {result?.players.map((p, idx) => (
              <div
                key={p.id}
                className="min-h-[40px] inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold bg-white/5"
                style={{ borderColor: SERIES_COLORS[idx] }}
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: SERIES_COLORS[idx] }} />
                <span>{p.fullname}</span>
                <button
                  onClick={() => removePlayer(p.id)}
                  aria-label={`Remove ${p.fullname}`}
                  className="text-slate-400 hover:text-cricketred p-0.5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {selectedIds.length < 2 && (
              <span className="text-xs text-neongreen">Pick at least 2 players to ignite Face-Off Mode.</span>
            )}
          </div>

          {selectedIds.length < 3 && (
            <div className="relative max-w-md">
              <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3">
                <Search className="h-4 w-4 text-electriccyan" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Add a challenger (max 3)..."
                  className="w-full min-h-[44px] bg-transparent px-2.5 text-sm focus:outline-none"
                />
              </div>
              {hits.length > 0 && (
                <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl bg-void border border-electriccyan/50 shadow-2xl overflow-hidden">
                  {hits.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addPlayer(p.id)}
                      className="w-full min-h-[44px] text-left px-3.5 py-2 text-sm text-floodlight hover:bg-electriccyan/15 flex items-center justify-between border-b border-white/10 last:border-none"
                    >
                      <span>
                        <strong>{p.fullname}</strong>{" "}
                        <span className="text-xs text-slate-400">({p.country_name})</span>
                      </span>
                      <Plus className="h-4 w-4 text-neongreen" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </HudPanel>

      {loading && <CricketBallLoader label="Charging VS Face-Off Arena..." />}
      {error && <div className="hud-surface p-5 text-sm text-cricketred">{error}</div>}

      {/* Fight-Intro Head-to-Head Stage */}
      {!loading && leftP && rightP && (
        <div className="relative overflow-hidden rounded-3xl hud-surface hud-brackets bg-void/95 text-floodlight border-neongreen/35 p-6 sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-stadium-glow opacity-75" />
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
            {/* Challenger 1 enters from Left */}
            <motion.div
              key={`left-${leftP.id}`}
              initial={reducedMotion ? undefined : { x: -70, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className="md:col-span-5 flex items-center gap-4 rounded-2xl bg-neongreen/10 border border-neongreen/40 p-4"
            >
              <PlayerAvatar name={leftP.fullname} imagePath={leftP.image_path} hasPhoto={leftP.has_photo} size="lg" />
              <div className="min-w-0">
                <Link href={`/players/${leftP.id}`} className="font-display font-bold text-lg text-neongreen hover:underline truncate block">
                  {leftP.fullname}
                </Link>
                <div className="text-xs text-slate-300">{leftP.country_name} • {leftP.battingstyle || "N/A"}</div>
                <div className="mt-1.5"><RoleBadge role={leftP.position} /></div>
              </div>
            </motion.div>

            {/* VS Lightning Flash */}
            <motion.div
              key={`vs-${leftP.id}-${rightP.id}`}
              initial={reducedMotion ? undefined : { scale: 2.2, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.35 }}
              className="md:col-span-1 flex flex-col items-center justify-center py-2"
            >
              <div className="h-12 w-12 rounded-full bg-cricketred/20 border-2 border-cricketred shadow-neon-red flex items-center justify-center">
                <Zap className="h-5 w-5 text-cricketred" />
              </div>
              <span className="font-display font-black text-sm tracking-widest text-floodlight mt-1">VS</span>
            </motion.div>

            {/* Challenger 2 enters from Right */}
            <motion.div
              key={`right-${rightP.id}`}
              initial={reducedMotion ? undefined : { x: 70, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 20 }}
              className="md:col-span-5 flex items-center justify-end text-right gap-4 rounded-2xl bg-electriccyan/10 border border-electriccyan/40 p-4"
            >
              <div className="min-w-0">
                <Link href={`/players/${rightP.id}`} className="font-display font-bold text-lg text-electriccyan hover:underline truncate block">
                  {rightP.fullname}
                </Link>
                <div className="text-xs text-slate-300">{rightP.country_name} • {rightP.battingstyle || "N/A"}</div>
                <div className="mt-1.5 flex justify-end"><RoleBadge role={rightP.position} /></div>
              </div>
              <PlayerAvatar name={rightP.fullname} imagePath={rightP.image_path} hasPhoto={rightP.has_photo} size="lg" />
            </motion.div>

            {/* Third challenger (3-way face-off) */}
            {thirdP && (
              <motion.div
                key={`third-${thirdP.id}`}
                initial={reducedMotion ? undefined : { y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 20, delay: 0.15 }}
                className="md:col-span-11 md:w-1/2 md:mx-auto flex items-center gap-4 rounded-2xl bg-cricketred/10 border border-cricketred/40 p-4"
              >
                <PlayerAvatar name={thirdP.fullname} imagePath={thirdP.image_path} hasPhoto={thirdP.has_photo} size="lg" />
                <div className="min-w-0">
                  <Link href={`/players/${thirdP.id}`} className="font-display font-bold text-lg text-cricketred hover:underline truncate block">
                    {thirdP.fullname}
                  </Link>
                  <div className="text-xs text-slate-300">{thirdP.country_name} • {thirdP.battingstyle || "N/A"}</div>
                  <div className="mt-1.5"><RoleBadge role={thirdP.position} /></div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Bar-by-Bar Stat Battle with Glowing Row Winners */}
          {thirdP ? (
            <ThreeWayBattle result={result} reducedMotion={reducedMotion} />
          ) : (
          <div className="relative z-10 mt-6 space-y-3">
            {result.radar_data.map((row) => {
              const v1 = row.values[String(leftP.id)] ?? 0;
              const v2 = row.values[String(rightP.id)] ?? 0;
              const leftWins = v1 > v2;
              const rightWins = v2 > v1;
              return (
                <div key={row.metric} className="space-y-1">
                  <div className="flex items-center justify-between text-xs font-hud">
                    <span className={`font-bold flex items-center gap-1 ${leftWins ? "text-neongreen" : "text-slate-400"}`}>
                      {leftWins && <Trophy className="h-3 w-3 text-neongreen" />} {v1}
                    </span>
                    <span className="uppercase tracking-widest text-slate-300 text-[11px]">{row.metric}</span>
                    <span className={`font-bold flex items-center gap-1 ${rightWins ? "text-electriccyan" : "text-slate-400"}`}>
                      {v2} {rightWins && <Trophy className="h-3 w-3 text-electriccyan" />}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-2.5 rounded-full bg-white/10 overflow-hidden flex justify-end">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, v1)}%` }}
                        transition={{ duration: 0.6 }}
                        className={`h-full rounded-full ${leftWins ? "bg-neongreen shadow-neon-green" : "bg-neongreen/45"}`}
                      />
                    </div>
                    <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(100, v2)}%` }}
                        transition={{ duration: 0.6 }}
                        className={`h-full rounded-full ${rightWins ? "bg-electriccyan shadow-neon-cyan" : "bg-electriccyan/45"}`}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>
      )}

      {/* Overlaid Radar Chart (supports 2 or 3 players) */}
      {!loading && result && (
        <HudPanel title="Overlaid Neon Radar Comparison" badge={`${result.players.length} PLAYERS`} accent="green">
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={chartData}>
                <PolarGrid stroke="rgba(148,163,184,0.25)" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                {result.players.map((p, idx) => (
                  <Radar
                    key={p.id}
                    name={p.fullname}
                    dataKey={seriesKey(p.id)}
                    stroke={SERIES_COLORS[idx]}
                    fill={SERIES_COLORS[idx]}
                    fillOpacity={0.22}
                    strokeWidth={2}
                  />
                ))}
                <Legend />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </HudPanel>
      )}
    </div>
  );
}

const BATTLE_COLORS = [
  { text: "text-neongreen", bar: "bg-neongreen", glow: "shadow-neon-green" },
  { text: "text-electriccyan", bar: "bg-electriccyan", glow: "shadow-neon-cyan" },
  { text: "text-cricketred", bar: "bg-cricketred", glow: "shadow-neon-red" },
];

/** Stat battle for 3 players: one bar per player per metric, the row winner glows. */
function ThreeWayBattle({ result, reducedMotion }: { result: CompareResponse; reducedMotion: boolean }) {
  return (
    <div className="relative z-10 mt-6 space-y-4">
      {result.radar_data.map((row) => {
        const vals = result.players.map((p) => row.values[String(p.id)] ?? 0);
        const best = Math.max(...vals);
        const winners = vals.filter((v) => v === best).length;
        return (
          <div key={row.metric} className="space-y-1">
            <div className="text-center uppercase tracking-widest text-slate-300 text-[11px] font-hud">{row.metric}</div>
            {result.players.map((p, idx) => {
              const v = vals[idx];
              const wins = v === best && winners === 1;
              const c = BATTLE_COLORS[idx];
              return (
                <div key={p.id} className="grid grid-cols-[minmax(0,8rem)_1fr_3.5rem] items-center gap-2 text-xs font-hud">
                  <span className={`truncate ${c.text}`}>{p.fullname}</span>
                  <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                    <motion.div
                      initial={reducedMotion ? false : { width: 0 }}
                      animate={{ width: `${Math.min(100, v)}%` }}
                      transition={{ duration: 0.6 }}
                      className={`h-full rounded-full ${wins ? `${c.bar} ${c.glow}` : `${c.bar} opacity-45`}`}
                    />
                  </div>
                  <span className={`font-bold flex items-center justify-end gap-1 ${wins ? c.text : "text-slate-400"}`}>
                    {wins && <Trophy className={`h-3 w-3 ${c.text}`} />} {v}
                  </span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<CricketBallLoader label="Loading Face-Off Arena..." />}>
      <CompareContent />
    </Suspense>
  );
}
