"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Plus, Search, ShieldCheck, Sparkles, Trash2, X } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { HudPanel } from "@/components/ui/HudPanel";
import { ScoreNumber } from "@/components/ui/ScoreNumber";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { PlayerSummary, SquadAnalyzeResponse } from "@/types/pitchiq";

interface FieldSlot {
  index: number;
  label: string;
  x: number;
  y: number;
}

const FIELD_SLOTS: FieldSlot[] = [
  { index: 0, label: "Opener 1", x: 34, y: 18 },
  { index: 1, label: "Opener 2", x: 66, y: 18 },
  { index: 2, label: "No. 3", x: 20, y: 36 },
  { index: 3, label: "No. 4", x: 50, y: 34 },
  { index: 4, label: "No. 5", x: 80, y: 36 },
  { index: 5, label: "Keeper", x: 50, y: 52 },
  { index: 6, label: "Allrounder 1", x: 24, y: 58 },
  { index: 7, label: "Allrounder 2", x: 76, y: 58 },
  { index: 8, label: "Bowler 1", x: 22, y: 80 },
  { index: 9, label: "Bowler 2", x: 50, y: 84 },
  { index: 10, label: "Bowler 3", x: 78, y: 80 },
];

export default function SquadBuilderPage() {
  const { t } = useI18n();
  const { playSfx, haptic, reducedMotion } = useEffects();
  const { unlock } = useAchievements();

  const [slots, setSlots] = useState<(PlayerSummary | null)[]>(Array(11).fill(null));
  const [search, setSearch] = useState("");
  const [pool, setPool] = useState<PlayerSummary[]>([]);
  const [analysis, setAnalysis] = useState<SquadAnalyzeResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draggedPlayer, setDraggedPlayer] = useState<{ player: PlayerSummary; fromSlot?: number } | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      api
        .getPlayers({ q: search || undefined, sort_by: "confidence", sort_order: "desc", page_size: 16 })
        .then((res) => setPool(res.items))
        .catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, [search]);

  const filledCount = slots.filter(Boolean).length;
  useEffect(() => {
    if (filledCount !== 11) {
      setAnalysis(null);
      return;
    }
    const ids = slots.map((p) => p!.id);
    setAnalyzing(true);
    setError(null);
    api
      .analyzeSquad(ids)
      .then((res) => {
        setAnalysis(res);
        playSfx("batCrack");
        unlock("built_xi");
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Squad analysis failed."))
      .finally(() => setAnalyzing(false));
  }, [slots, filledCount, playSfx, unlock]);

  const placeInSlot = (slotIdx: number, player: PlayerSummary, fromSlot?: number) => {
    haptic(12);
    playSfx("clunk");
    setSlots((prev) => {
      const next = [...prev];
      const existingIdx = next.findIndex((p) => p?.id === player.id);
      if (fromSlot !== undefined) {
        const targetPlayer = next[slotIdx];
        next[slotIdx] = player;
        next[fromSlot] = targetPlayer;
      } else {
        if (existingIdx !== -1) next[existingIdx] = null;
        next[slotIdx] = player;
      }
      return next;
    });
  };

  const addToNextEmpty = (player: PlayerSummary) => {
    haptic(10);
    playSfx("tick");
    setSlots((prev) => {
      if (prev.some((p) => p?.id === player.id)) return prev;
      const idx = prev.findIndex((p) => p === null);
      if (idx === -1) return prev;
      const next = [...prev];
      next[idx] = player;
      return next;
    });
  };

  const removeSlot = (idx: number) => {
    playSfx("tick");
    setSlots((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
  };

  const autoFillCountry = async (country: string) => {
    setError(null);
    try {
      const [bats, wks, ars, bowls] = await Promise.all([
        api.getPlayers({ country, role: "Batsman", sort_by: "confidence", sort_order: "desc", page_size: 4 }),
        api.getPlayers({ country, role: "Wicketkeeper", sort_by: "confidence", sort_order: "desc", page_size: 1 }),
        api.getPlayers({ country, role: "Allrounder", sort_by: "confidence", sort_order: "desc", page_size: 2 }),
        api.getPlayers({ country, role: "Bowler", sort_by: "confidence", sort_order: "desc", page_size: 4 }),
      ]);
      const combined = [...bats.items, ...wks.items, ...ars.items, ...bowls.items];
      const unique: PlayerSummary[] = [];
      const seen = new Set<number>();
      for (const p of combined) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          unique.push(p);
        }
      }
      const padded: (PlayerSummary | null)[] = Array(11).fill(null);
      unique.slice(0, 11).forEach((p, i) => {
        padded[i] = p;
      });
      setSlots(padded);
    } catch {
      setError(`Could not auto-fill ${country} XI.`);
    }
  };

  const swapWithSuggestion = (replacement: PlayerSummary) => {
    playSfx("clunk");
    setSlots((prev) => {
      if (prev.some((p) => p?.id === replacement.id)) return prev;
      const next = [...prev];
      const emptyIdx = next.findIndex((p) => p === null);
      if (emptyIdx !== -1) next[emptyIdx] = replacement;
      else next[10] = replacement;
      return next;
    });
  };

  const isUnbalanced = Boolean(analysis && analysis.balance_score < 65);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight">{t("squadTitle")}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t("squadSubtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {["Bangladesh", "India", "Pakistan", "Australia"].map((c) => (
            <MagneticButton
              key={c}
              variant="cyan"
              size="sm"
              onClick={() => autoFillCountry(c)}
              title="Auto-picks the players the model is most confident about for each role. Not the official national XI."
            >
              Auto {c} XI
            </MagneticButton>
          ))}
          <MagneticButton
            variant="ghost"
            size="sm"
            icon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => setSlots(Array(11).fill(null))}
          >
            Clear
          </MagneticButton>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Player Pool */}
        {/* On phones the pitch comes first so added players are visible without scrolling past the roster. */}
        <HudPanel title="Player Roster" badge={`${filledCount}/11`} className="lg:col-span-4 order-2 lg:order-none">
          <div className="flex flex-col max-h-[600px]">
            <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 mb-3">
              <Search className="h-4 w-4 text-neongreen" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search to drag or add..."
                className="w-full min-h-[44px] bg-transparent px-2.5 text-sm focus:outline-none"
              />
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {pool.map((p) => {
                const inSquad = slots.some((s) => s?.id === p.id);
                return (
                  <div
                    key={p.id}
                    draggable={!inSquad}
                    onDragStart={() => setDraggedPlayer({ player: p })}
                    className={`rounded-xl border p-2.5 flex items-center justify-between gap-2 transition ${
                      inSquad
                        ? "opacity-45 border-neongreen/30 bg-neongreen/5"
                        : "border-[var(--border-subtle)] hover:border-neongreen/60 cursor-grab active:cursor-grabbing"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{p.fullname}</div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {p.country_name} • {p.position}
                        </div>
                      </div>
                    </div>
                    <button
                      disabled={inSquad || filledCount >= 11}
                      onClick={() => addToNextEmpty(p)}
                      aria-label={`Add ${p.fullname}`}
                      className="min-h-[36px] min-w-[36px] rounded-lg bg-neongreen/20 hover:bg-neongreen text-neongreen hover:text-void flex items-center justify-center transition disabled:opacity-30"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </HudPanel>

        {/* Top-Down 2.5D Stadium Field + Power Gauge */}
        <div className="lg:col-span-8 space-y-5 order-1 lg:order-none">
          <div style={{ perspective: "900px" }}>
            <div
              className="relative rounded-3xl overflow-hidden border border-neongreen/40 bg-void shadow-neon-green aspect-[4/5] sm:aspect-[16/10] sm:min-h-[420px]"
              style={reducedMotion ? undefined : { transform: "rotateX(8deg)", transformStyle: "preserve-3d" }}
            >
              <svg viewBox="0 0 800 500" className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
                <defs>
                  <radialGradient id="neonField" cx="50%" cy="50%" r="55%">
                    <stop offset="0%" stopColor="#146c43" />
                    <stop offset="65%" stopColor="#0B3D2E" />
                    <stop offset="100%" stopColor="#05070A" />
                  </radialGradient>
                </defs>
                <rect width="800" height="500" fill="#05070A" />
                <ellipse
                  cx="400"
                  cy="250"
                  rx="370"
                  ry="225"
                  fill="url(#neonField)"
                  stroke="#39FF88"
                  strokeWidth="3"
                  strokeOpacity="0.75"
                />
                <ellipse
                  cx="400"
                  cy="250"
                  rx="195"
                  ry="125"
                  fill="none"
                  stroke="#00E5FF"
                  strokeWidth="1.5"
                  strokeDasharray="8 6"
                  strokeOpacity="0.65"
                />
                <rect
                  x="378"
                  y="185"
                  width="44"
                  height="130"
                  rx="4"
                  fill="#c2a375"
                  fillOpacity="0.82"
                  stroke="#F5F7FA"
                  strokeWidth="1.5"
                />
                <line x1="378" y1="203" x2="422" y2="203" stroke="#FFFFFF" strokeWidth="1.5" />
                <line x1="378" y1="297" x2="422" y2="297" stroke="#FFFFFF" strokeWidth="1.5" />
              </svg>

              {FIELD_SLOTS.map((slot) => {
                const p = slots[slot.index];
                return (
                  <div
                    key={slot.index}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (draggedPlayer) {
                        placeInSlot(slot.index, draggedPlayer.player, draggedPlayer.fromSlot);
                        setDraggedPlayer(null);
                      }
                    }}
                    style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  >
                    {p ? (
                      <motion.div
                        key={p.id}
                        initial={reducedMotion ? undefined : { scale: 1.35, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: "spring", stiffness: 360, damping: 20 }}
                        draggable
                        onDragStart={() => setDraggedPlayer({ player: p, fromSlot: slot.index })}
                        className="group relative flex flex-col items-center cursor-grab active:cursor-grabbing"
                      >
                        <button
                          onClick={() => removeSlot(slot.index)}
                          aria-label={`Remove ${p.fullname}`}
                          className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-cricketred text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition shadow"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="sm" />
                        <div className="mt-1 rounded-md bg-void/90 border border-neongreen/60 px-2 py-0.5 text-[10px] font-bold text-white whitespace-nowrap max-w-[110px] truncate shadow">
                          {p.fullname.split(" ").slice(-1)[0]}
                        </div>
                        <div className="text-[9px] text-electriccyan font-hud uppercase">{p.position}</div>
                      </motion.div>
                    ) : (
                      <div className="flex flex-col items-center">
                        <div className="h-10 w-10 rounded-full border-2 border-dashed border-neongreen/65 bg-void/70 flex items-center justify-center text-neongreen text-xs font-display font-bold">
                          {slot.index + 1}
                        </div>
                        <span className="mt-0.5 text-[10px] font-hud font-semibold text-floodlight bg-void/80 px-1.5 rounded">
                          {slot.label}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {analyzing && <CricketBallLoader label="Charging Squad Power Gauge..." />}
          {error && <div className="hud-surface p-4 text-sm text-cricketred">{error}</div>}

          {filledCount < 11 && !analyzing && (
            <div className="hud-surface p-5 text-sm text-[var(--text-secondary)] flex items-center justify-between">
              <span>
                Add <strong>{11 - filledCount}</strong> more player(s) to power up the XI Balance Gauge.
              </span>
              <span className="scoreboard-num text-neongreen font-bold">{filledCount} / 11</span>
            </div>
          )}

          {analysis && !analyzing && (
            <div className="space-y-4">
              {/* Power-Gauge Role Balance Meter (flashes cricket red when unbalanced) */}
              <HudPanel
                accent={isUnbalanced ? "red" : "green"}
                badge={isUnbalanced ? "UNBALANCED ALERT" : "MATCH READY"}
                className={isUnbalanced && !reducedMotion ? "animate-pulse border-cricketred shadow-neon-red" : ""}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <ShieldCheck className={`h-8 w-8 ${isUnbalanced ? "text-cricketred" : "text-neongreen"}`} />
                      <div>
                        <div className="text-xs uppercase font-hud tracking-widest text-[var(--text-secondary)]">
                          XI Power-Balance Gauge
                        </div>
                        <div
                          className={`text-3xl font-black ${
                            isUnbalanced ? "text-cricketred" : "text-neongreen"
                          }`}
                        >
                          <ScoreNumber value={analysis.balance_score} />{" "}
                          <span className="text-sm text-[var(--text-secondary)]">/ 100</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(analysis.role_counts).map(([role, count]) => (
                        <div key={role} className="rounded-xl bg-white/5 border border-white/10 px-3 py-1.5 text-xs">
                          <span className="text-[var(--text-secondary)]">{role}: </span>
                          <strong className="font-hud text-electriccyan">{count}</strong>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Segmented Neon Power Bar */}
                  <div className="h-4 rounded-full bg-black/50 border border-white/10 overflow-hidden p-0.5">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${analysis.balance_score}%` }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      className={`h-full rounded-full ${
                        analysis.balance_score >= 80
                          ? "bg-gradient-to-r from-neongreen to-electriccyan shadow-neon-green"
                          : analysis.balance_score >= 65
                          ? "bg-electriccyan"
                          : "bg-cricketred shadow-neon-red"
                      }`}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl bg-white/5 p-3">
                      <div className="text-[var(--text-secondary)]">Pace / Spin</div>
                      <div className="font-bold text-sm mt-0.5 font-hud text-neongreen">
                        {analysis.bowling_mix.pace}P / {analysis.bowling_mix.spin}S
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <div className="text-[var(--text-secondary)]">Left-Arm Bowl</div>
                      <div className="font-bold text-sm mt-0.5 font-hud text-electriccyan">
                        {analysis.bowling_mix.left_arm}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <div className="text-[var(--text-secondary)]">Left / Right Bat</div>
                      <div className="font-bold text-sm mt-0.5 font-hud">
                        {analysis.handedness_mix.left_hand_bat}L / {analysis.handedness_mix.right_hand_bat}R
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/5 p-3">
                      <div className="text-[var(--text-secondary)]">Avg Age</div>
                      <div className="font-bold text-sm mt-0.5 font-hud">
                        {analysis.average_age ? `${analysis.average_age} yrs` : "N/A"}
                      </div>
                    </div>
                  </div>
                </div>
              </HudPanel>

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <HudPanel accent="green">
                  <div className="text-sm font-display font-bold text-neongreen flex items-center gap-1.5 mb-2">
                    <CheckCircle2 className="h-4 w-4" /> Strengths
                  </div>
                  <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                    {analysis.strengths.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                </HudPanel>
                <HudPanel accent="red">
                  <div className="text-sm font-display font-bold text-cricketred flex items-center gap-1.5 mb-2">
                    <AlertTriangle className="h-4 w-4" /> Weaknesses
                  </div>
                  {analysis.weaknesses.length === 0 ? (
                    <p className="text-xs text-neongreen">No major structural weaknesses detected!</p>
                  ) : (
                    <ul className="space-y-1.5 text-xs text-[var(--text-secondary)]">
                      {analysis.weaknesses.map((w) => (
                        <li key={w}>• {w}</li>
                      ))}
                    </ul>
                  )}
                </HudPanel>
              </div>

              {/* Replacement Suggestions */}
              {analysis.suggestions.length > 0 && (
                <HudPanel title="Suggested Replacements" badge="1-CLICK SWAP" accent="cyan">
                  <div className="space-y-4">
                    {analysis.suggestions.map((sug) => (
                      <div key={sug.issue} className="space-y-2 border-t border-white/10 pt-3 first:border-none first:pt-0">
                        <div className="text-xs font-display font-bold text-electriccyan flex items-center gap-1.5">
                          <Sparkles className="h-3.5 w-3.5" /> {sug.issue}
                        </div>
                        <p className="text-xs text-[var(--text-secondary)]">{sug.recommendation}</p>
                        <div className="flex flex-wrap gap-2">
                          {sug.suggested_players.map((sp) => (
                            <div
                              key={sp.id}
                              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs"
                            >
                              <Link href={`/players/${sp.id}`} className="font-semibold hover:text-neongreen">
                                {sp.fullname}
                              </Link>
                              <RoleBadge role={sp.position} subtle />
                              <button
                                onClick={() => swapWithSuggestion(sp)}
                                className="min-h-[32px] rounded-md bg-neongreen text-void font-display font-bold px-2.5 py-0.5 text-[10px]"
                              >
                                Swap In
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </HudPanel>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
