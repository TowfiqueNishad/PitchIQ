"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertCircle, FileSpreadsheet, Info, Radio, Search, Sparkles, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { HudPanel } from "@/components/ui/HudPanel";
import { ScoreNumber } from "@/components/ui/ScoreNumber";
import { ConfidenceGauge } from "@/components/ConfidenceGauge";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import { RoleBadge } from "@/components/RoleBadge";
import type { BatchPredictResponse, FilterOptions, PlayerDetail, PlayerSummary, PredictResponse } from "@/types/pitchiq";

const ROLE_COLORS: Record<string, string> = {
  Allrounder: "#39FF88",
  Batsman: "#00E5FF",
  Bowler: "#E10600",
  Wicketkeeper: "#A855F7",
};

export default function PredictPage() {
  const { t } = useI18n();
  const { reducedMotion, playSfx, haptic } = useEffects();
  const { recordPrediction } = useAchievements();

  const [tab, setTab] = useState<"single" | "batch">("single");
  const [filters, setFilters] = useState<FilterOptions | null>(null);

  // Form state
  const [country, setCountry] = useState("Bangladesh");
  const [battingstyle, setBattingstyle] = useState("left-hand-bat");
  const [bowlingstyle, setBowlingstyle] = useState("slow-left-arm-orthodox");
  const [age, setAge] = useState<string>("24");
  const [gender, setGender] = useState<"m" | "f">("m");

  // Pick existing player search
  const [playerSearch, setPlayerSearch] = useState("");
  const [playerHits, setPlayerHits] = useState<PlayerSummary[]>([]);
  // Full record of the auto-filled player. While set (and the form is untouched), the
  // request carries the player's exact DOB, photo flag and record date, so the result
  // matches the prediction shown on their profile page.
  const [pickedPlayer, setPickedPlayer] = useState<PlayerDetail | null>(null);

  // Third-Umpire Reveal State
  const [loading, setLoading] = useState(false);
  const [decisionPending, setDecisionPending] = useState(false);
  const [shockwaveKey, setShockwaveKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);

  // Batch state
  const [batchLoading, setBatchLoading] = useState(false);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [batchResult, setBatchResult] = useState<BatchPredictResponse | null>(null);

  useEffect(() => {
    api.getFilterOptions().then(setFilters).catch(() => {});
  }, []);

  useEffect(() => {
    const q = playerSearch.trim();
    if (q.length < 2) {
      setPlayerHits([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .getPlayers({ q, page_size: 5 })
        .then((res) => setPlayerHits(res.items))
        .catch(() => setPlayerHits([]));
    }, 220);
    return () => clearTimeout(timer);
  }, [playerSearch]);

  const applyExistingPlayer = async (p: PlayerSummary) => {
    setPlayerSearch("");
    setPlayerHits([]);
    setCountry(p.country_name || "Bangladesh");
    setBattingstyle(p.battingstyle || "");
    setBowlingstyle(p.bowlingstyle || "");
    // Leave age empty when unknown: the model treats "no DOB" as its own signal.
    setAge(p.age ? p.age.toFixed(1) : "");
    setGender(p.gender === "f" ? "f" : "m");
    try {
      setPickedPlayer(await api.getPlayer(p.id));
    } catch {
      setPickedPlayer(null);
    }
  };

  /** Any manual edit turns the form into a custom profile again. */
  const edited = <T,>(setter: (v: T) => void) => (v: T) => {
    setter(v);
    setPickedPlayer(null);
  };

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    if (!reducedMotion) {
      setDecisionPending(true);
      playSfx("clunk");
    }

    try {
      const [res] = await Promise.all([
        api.predict({
          country_name: country,
          battingstyle: battingstyle || null,
          bowlingstyle: bowlingstyle || null,
          gender,
          ...(pickedPlayer
            ? {
                dateofbirth: pickedPlayer.dateofbirth || null,
                age: pickedPlayer.dateofbirth ? null : age ? Number(age) : null,
                has_photo: pickedPlayer.has_photo,
                updated_at: pickedPlayer.updated_at || null,
              }
            : { age: age ? Number(age) : null }),
        }),
        reducedMotion ? Promise.resolve() : new Promise((r) => setTimeout(r, 1150)),
      ]);
      setDecisionPending(false);
      setResult(res);
      setShockwaveKey((k) => k + 1);
      playSfx("batCrack");
      haptic(18);
      recordPrediction();
      // Celebrate only confident calls; a near coin-flip shouldn't get confetti.
      if (!reducedMotion && res.confidence >= 0.5) {
        confetti({
          particleCount: 55,
          spread: 65,
          origin: { y: 0.55 },
          colors: ["#39FF88", "#00E5FF", "#F5F7FA", "#E10600"],
        });
      }
    } catch (err) {
      setDecisionPending(false);
      setError(err instanceof Error ? err.message : "Prediction failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleBatchUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBatchLoading(true);
    setBatchError(null);
    try {
      const res = await api.predictBatch(file);
      setBatchResult(res);
      playSfx("batCrack");
    } catch (err) {
      setBatchError(err instanceof Error ? err.message : "Batch CSV prediction failed.");
    } finally {
      setBatchLoading(false);
    }
  };

  const probChartData = result
    ? Object.entries(result.probabilities).map(([role, val]) => ({
        role,
        prob: Math.round(val * 1000) / 10,
      }))
    : [];

  // Flag predictions where the runner-up is within 5 percentage points.
  const closeCall = (() => {
    if (!result) return null;
    const sorted = Object.entries(result.probabilities).sort((a, b) => b[1] - a[1]);
    if (sorted.length < 2) return null;
    const gap = (sorted[0][1] - sorted[1][1]) * 100;
    return gap < 5 ? { second: sorted[1][0], gap } : null;
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight">{t("predictTitle")}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t("predictSubtitle")}</p>
        </div>
        <div className="inline-flex rounded-xl hud-surface p-1 self-start">
          <button
            onClick={() => setTab("single")}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-display font-bold transition ${
              tab === "single" ? "bg-neongreen text-void" : "text-[var(--text-secondary)]"
            }`}
          >
            {t("tabSingle")}
          </button>
          <button
            onClick={() => setTab("batch")}
            className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs font-display font-bold transition flex items-center gap-1.5 ${
              tab === "batch" ? "bg-electriccyan text-void" : "text-[var(--text-secondary)]"
            }`}
          >
            <FileSpreadsheet className="h-4 w-4" /> {t("tabBatch")}
          </button>
        </div>
      </div>

      {/* Honest Model Note */}
      <div className="hud-surface p-3.5 border-l-4 border-l-electriccyan flex items-start gap-3">
        <Info className="h-5 w-5 text-electriccyan shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{t("honestModelNotice")}</p>
      </div>

      {tab === "single" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Form Panel */}
          <HudPanel title={t("formProfileInput")} badge="CATBOOST" className="lg:col-span-5">
            <div className="space-y-5">
              {/* Auto-fill from existing player */}
              <div className="relative">
                <label htmlFor="pp-autofill" className="block text-xs font-hud uppercase tracking-wider text-electriccyan mb-1.5">
                  {t("formAutofill")}
                </label>
                <div className="flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3">
                  <Search className="h-4 w-4 text-neongreen" />
                  <input
                    type="text"
                    id="pp-autofill"
                    value={playerSearch}
                    onChange={(e) => setPlayerSearch(e.target.value)}
                    placeholder={t("formAutofillPlaceholder")}
                    className="w-full min-h-[44px] bg-transparent px-2.5 text-sm focus:outline-none"
                  />
                </div>
                {playerHits.length > 0 && (
                  <div className="absolute z-30 left-0 right-0 mt-1 rounded-xl bg-void border border-neongreen/50 shadow-2xl overflow-hidden">
                    {playerHits.map((p) => (
                      <button
                        type="button"
                        key={p.id}
                        onClick={() => applyExistingPlayer(p)}
                        className="w-full min-h-[44px] text-left px-3.5 py-2 text-sm text-floodlight hover:bg-neongreen/15 flex items-center justify-between border-b border-white/10 last:border-none"
                      >
                        <span>
                          <span className="font-semibold">{p.fullname}</span>{" "}
                          <span className="text-xs text-slate-400">({p.country_name})</span>
                        </span>
                        <RoleBadge role={p.position} />
                      </button>
                    ))}
                  </div>
                )}
                {pickedPlayer && (
                  <div className="mt-2 text-xs text-neongreen flex items-center justify-between">
                    <span>
                      Loaded <strong>{pickedPlayer.fullname}</strong> (Actual: {pickedPlayer.position})
                    </span>
                    <button
                      type="button"
                      onClick={() => setPickedPlayer(null)}
                      className="underline text-[var(--text-secondary)]"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              <form onSubmit={handlePredict} className="space-y-4">
                <div>
                  <label htmlFor="pp-country" className="block text-xs font-hud uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                    {t("formCountry")}
                  </label>
                  <select
                    id="pp-country"
                      value={country}
                    onChange={(e) => edited(setCountry)(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                  >
                    {(filters?.countries || ["Bangladesh", "India", "Pakistan", "Australia", "England"]).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pp-bat" className="block text-xs font-hud uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      {t("formBatting")}
                    </label>
                    <select
                      id="pp-bat"
                      value={battingstyle}
                      onChange={(e) => edited(setBattingstyle)(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                    >
                      <option value="">{t("formBatUnknown")}</option>
                      {(filters?.batting_styles || ["right-hand-bat", "left-hand-bat"]).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="pp-bowl" className="block text-xs font-hud uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      {t("formBowling")}
                    </label>
                    <select
                      id="pp-bowl"
                      value={bowlingstyle}
                      onChange={(e) => edited(setBowlingstyle)(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                    >
                      <option value="">{t("formBowlNone")}</option>
                      {(
                        filters?.bowling_styles || [
                          "right-arm-fast-medium",
                          "right-arm-offbreak",
                          "slow-left-arm-orthodox",
                          "legbreak",
                          "left-arm-fast-medium",
                        ]
                      ).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pp-age" className="block text-xs font-hud uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      {t("formAge")}
                    </label>
                    <input
                      type="number"
                      min={10}
                      max={80}
                      step="any"
                      id="pp-age"
                      value={age}
                      onChange={(e) => edited(setAge)(e.target.value)}
                      placeholder="Unknown"
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="pp-gender" className="block text-xs font-hud uppercase tracking-wider text-[var(--text-secondary)] mb-1">
                      {t("formGender")}
                    </label>
                    <select
                      id="pp-gender"
                      value={gender}
                      onChange={(e) => edited(setGender)(e.target.value as "m" | "f")}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                    >
                      <option value="m">{t("formMale")}</option>
                      <option value="f">{t("formFemale")}</option>
                    </select>
                  </div>
                </div>

                <MagneticButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  shockwaveKey={shockwaveKey}
                  icon={<Sparkles className="h-4 w-4" />}
                  className="w-full"
                >
                  {loading ? t("predictLoading") : t("predictButton")}
                </MagneticButton>
              </form>
            </div>
          </HudPanel>

          {/* Third-Umpire Role Reveal Output */}
          <div className="lg:col-span-7 space-y-5">
            <AnimatePresence mode="wait">
              {decisionPending && (
                <motion.div
                  key="decision-pending"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.04 }}
                  className="hud-surface hud-brackets bg-void/95 border-cricketred shadow-neon-red p-10 text-center space-y-5 overflow-hidden relative"
                >
                  <motion.div
                    animate={{ y: ["-100%", "400%"] }}
                    transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }}
                    className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-cricketred/30 to-transparent"
                  />
                  <div className="inline-flex items-center gap-2 rounded-full bg-cricketred/20 border border-cricketred px-4 py-1 text-xs font-display uppercase tracking-widest text-cricketred animate-pulse">
                    <Radio className="h-4 w-4" /> THIRD UMPIRE REVIEW
                  </div>
                  <div className="font-display text-3xl sm:text-4xl font-black tracking-widest text-floodlight">
                    DECISION PENDING
                  </div>
                  <div className="flex justify-center gap-1.5">
                    {[0, 1, 2, 3, 4, 5].map((i) => (
                      <motion.span
                        key={i}
                        animate={{ scaleY: [0.4, 1.5, 0.4], opacity: [0.4, 1, 0.4] }}
                        transition={{ duration: 0.55, repeat: Infinity, delay: i * 0.08 }}
                        className="h-6 w-2 rounded-full bg-electriccyan inline-block"
                      />
                    ))}
                  </div>
                  <p className="text-xs font-hud uppercase tracking-widest text-slate-400">
                    Evaluating 20 profile features &amp; CatBoost TreeSHAP log-odds...
                  </p>
                </motion.div>
              )}

              {!decisionPending && loading && <CricketBallLoader label="Computing CatBoost probabilities..." />}

              {!decisionPending && error && (
                <div className="hud-surface p-5 border-cricketred/60 text-cricketred flex items-center gap-3">
                  <AlertCircle className="h-5 w-5 shrink-0" />
                  <span className="text-sm">{error}</span>
                </div>
              )}

              {!decisionPending && !loading && !result && !error && (
                <HudPanel title="Third-Umpire Hologram Display" badge="STANDBY">
                  <div className="py-10 text-center text-[var(--text-secondary)]">
                    <Sparkles className="h-11 w-11 mx-auto text-neongreen/70 mb-3" />
                    <p className="font-display font-bold text-[var(--text-primary)]">Awaiting Player Telemetry</p>
                    <p className="text-sm mt-1">
                      Submit a profile to trigger the Third-Umpire Role Reveal, probability hologram ring, and TreeSHAP breakdown.
                    </p>
                  </div>
                </HudPanel>
              )}

              {!decisionPending && !loading && result && (
                <motion.div
                  key="result-reveal"
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.12, y: -12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ type: "spring", stiffness: 260, damping: 20 }}
                  className="space-y-5"
                >
                  {/* Big Stadium Screen Slam Reveal */}
                  <HudPanel accent="green" badge="DECISION LOCKED">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                      <div className="flex flex-col items-center">
                        <div className="text-[11px] font-display uppercase tracking-[0.25em] text-neongreen mb-2">
                          {t("predictedRole")}
                        </div>
                        <ConfidenceGauge role={result.predicted_role} confidence={result.confidence} />
                        <div className="mt-2 text-xs font-hud text-electriccyan">
                          {t("confidence")}: <ScoreNumber value={result.confidence * 100} decimals={1} suffix="%" />
                        </div>
                        {closeCall && (
                          <div className="mt-2 rounded-lg border border-amber-400/50 bg-amber-400/10 px-3 py-1.5 text-xs text-amber-300 text-center">
                            {t("closeCall").replace("{second}", closeCall.second).replace("{gap}", closeCall.gap.toFixed(1))}
                          </div>
                        )}
                      </div>

                      <div className="h-52">
                        <div className="text-xs font-hud uppercase tracking-wider text-electriccyan mb-2">
                          {t("classProbabilities")}
                        </div>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={probChartData} layout="vertical" margin={{ left: 16, right: 16 }}>
                            <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                            <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                            <YAxis type="category" dataKey="role" width={92} tick={{ fontSize: 11 }} />
                            <Tooltip formatter={(v: number) => `${v}%`} />
                            <Bar dataKey="prob" radius={[0, 6, 6, 0]}>
                              {probChartData.map((entry) => (
                                <Cell key={entry.role} fill={ROLE_COLORS[entry.role] || "#39FF88"} />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </HudPanel>

                  {/* TreeSHAP Feature Contributions */}
                  <HudPanel
                    title={`Why ${result.predicted_role}? (CatBoost TreeSHAP)`}
                    subtitle={`Neon green pushes toward ${result.predicted_role}; cricket red pushes away.`}
                    accent="cyan"
                  >
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={result.top_features}
                          layout="vertical"
                          margin={{ left: 20, right: 20, top: 4, bottom: 4 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                          <XAxis type="number" tick={{ fontSize: 11 }} />
                          <YAxis type="category" dataKey="label" width={140} tick={{ fontSize: 11 }} />
                          <ReferenceLine x={0} stroke="#94A3B8" />
                          <Tooltip formatter={(v: number) => [v.toFixed(4), "SHAP log-odds"]} />
                          <Bar dataKey="contribution" radius={[4, 4, 4, 4]}>
                            {result.top_features.map((f) => (
                              <Cell key={f.feature} fill={f.contribution >= 0 ? "#39FF88" : "#E10600"} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </HudPanel>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      ) : (
        /* Batch CSV Tab */
        <HudPanel title="Batch CSV Scoring" badge="MAX 1,000 ROWS" accent="cyan">
          <div className="space-y-5">
            <div className="border-2 border-dashed border-electriccyan/40 rounded-2xl p-8 text-center">
              <Upload className="h-9 w-9 mx-auto text-electriccyan mb-2" />
              <h2 className="font-display font-bold text-base">Upload Players CSV</h2>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                Columns: <code>fullname, dateofbirth, gender, battingstyle, bowlingstyle, country_name, continent_name</code>
              </p>
              <label className="mt-4 min-h-[44px] inline-flex items-center gap-2 cursor-pointer rounded-xl bg-electriccyan text-void font-display font-bold text-xs px-5 py-2.5 shadow-neon-cyan transition">
                <FileSpreadsheet className="h-4 w-4" />
                Choose CSV File
                <input type="file" accept=".csv" onChange={handleBatchUpload} className="hidden" />
              </label>
            </div>

            {batchLoading && <CricketBallLoader label="Scoring CSV rows with CatBoost..." />}
            {batchError && <div className="text-sm text-cricketred">{batchError}</div>}

            {batchResult && (
              <div className="space-y-3">
                <div className="text-sm font-hud">
                  Scored <span className="text-neongreen font-bold">{batchResult.count}</span> players
                </div>
                <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-void text-neongreen text-xs font-display uppercase">
                      <tr>
                        <th className="px-4 py-2.5">#</th>
                        <th className="px-4 py-2.5">Player</th>
                        <th className="px-4 py-2.5">Country</th>
                        <th className="px-4 py-2.5">Predicted</th>
                        <th className="px-4 py-2.5">Confidence</th>
                        <th className="px-4 py-2.5">Actual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {batchResult.predictions.slice(0, 100).map((row) => (
                        <tr key={row.row_index} className="hover:bg-neongreen/5">
                          <td className="px-4 py-2 font-mono text-xs">{row.row_index + 1}</td>
                          <td className="px-4 py-2 font-semibold">{row.fullname || `Row ${row.row_index + 1}`}</td>
                          <td className="px-4 py-2">{row.country_name || "—"}</td>
                          <td className="px-4 py-2">
                            <RoleBadge role={row.predicted_role} />
                          </td>
                          <td className="px-4 py-2 font-mono">{(row.confidence * 100).toFixed(1)}%</td>
                          <td className="px-4 py-2 text-xs text-[var(--text-secondary)]">
                            {row.actual_position || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </HudPanel>
      )}
    </div>
  );
}
