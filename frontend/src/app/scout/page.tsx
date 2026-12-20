"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import confetti from "canvas-confetti";
import { ArrowLeft, ArrowRight, Compass, RotateCcw, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { NeonCard } from "@/components/ui/NeonCard";
import { HudPanel } from "@/components/ui/HudPanel";
import { ConfidenceGauge } from "@/components/ConfidenceGauge";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { FilterOptions, PredictResponse } from "@/types/pitchiq";

const STEPS = [
  { id: 0, title: "Where do you play?", subtitle: "Select your cricket nation" },
  { id: 1, title: "How do you hold the willow?", subtitle: "Choose your batting stance" },
  { id: 2, title: "What's your bowling weapon?", subtitle: "Pick your primary bowling style" },
  { id: 3, title: "Final Bio Check", subtitle: "Age and category for exact feature parity" },
];

export default function ScoutPage() {
  const { t } = useI18n();
  const { reducedMotion, playSfx, haptic } = useEffects();
  const { recordScout } = useAchievements();

  const [filters, setFilters] = useState<FilterOptions | null>(null);
  const [step, setStep] = useState(0);
  const [country, setCountry] = useState("Bangladesh");
  const [battingstyle, setBattingstyle] = useState("right-hand-bat");
  const [bowlingstyle, setBowlingstyle] = useState("right-arm-fast-medium");
  const [age, setAge] = useState("20");
  const [gender, setGender] = useState<"m" | "f">("m");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictResponse | null>(null);

  useEffect(() => {
    api.getFilterOptions().then(setFilters).catch(() => {});
  }, []);

  const goNext = () => {
    haptic(8);
    playSfx("tick");
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const goPrev = () => {
    haptic(8);
    playSfx("tick");
    setStep((s) => Math.max(0, s - 1));
  };

  const runScout = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.predict({
        country_name: country,
        battingstyle: battingstyle || null,
        bowlingstyle: bowlingstyle || null,
        age: age ? Number(age) : null,
        gender,
        include_similar: true,
        similar_k: 3,
      });
      setResult(res);
      recordScout();
      playSfx("cheer");
      if (!reducedMotion) {
        confetti({
          particleCount: 50,
          spread: 70,
          origin: { y: 0.6 },
          colors: ["#39FF88", "#00E5FF", "#F5F7FA"],
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Talent Scout failed.");
    } finally {
      setLoading(false);
    }
  };

  const resetQuiz = () => {
    setResult(null);
    setStep(0);
    setError(null);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center">
        <div className="inline-flex items-center gap-1.5 text-xs font-display uppercase tracking-widest text-electriccyan">
          <Compass className="h-4 w-4" /> INTERACTIVE SCOUTING QUIZ
        </div>
        <h1 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight mt-1">{t("scoutTitle")}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t("scoutSubtitle")}</p>
      </div>

      {/* Progress Bar */}
      {!result && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs font-hud text-electriccyan">
            <span>
              Question {step + 1} of {STEPS.length}
            </span>
            <span>Swipe or tap Next</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <motion.div
              animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
              className="h-full bg-gradient-to-r from-neongreen to-electriccyan"
            />
          </div>
        </div>
      )}

      {loading && <CricketBallLoader label="Scanning 19,109 pros for your closest matches..." />}
      {error && <div className="hud-surface p-5 text-sm text-cricketred">{error}</div>}

      {/* Swipeable Step-by-Step Quiz Card */}
      {!loading && !result && (
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            drag={reducedMotion ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            onDragEnd={(_, info) => {
              if (info.offset.x < -70 && step < STEPS.length - 1) goNext();
              if (info.offset.x > 70 && step > 0) goPrev();
            }}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, x: -40 }}
            transition={{ duration: 0.25 }}
          >
            <HudPanel title={STEPS[step].title} subtitle={STEPS[step].subtitle} badge={`STEP 0${step + 1}`} accent="cyan">
              <div className="min-h-[180px] flex flex-col justify-center space-y-4">
                {step === 0 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {["Bangladesh", "India", "Pakistan", "Australia", "England", "New Zealand", "South Africa"].map(
                        (quick) => (
                          <button
                            key={quick}
                            type="button"
                            onClick={() => setCountry(quick)}
                            className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-hud font-bold border transition ${
                              country === quick
                                ? "bg-neongreen text-void border-neongreen shadow-neon-green"
                                : "bg-white/5 border-white/15 hover:border-neongreen/60"
                            }`}
                          >
                            {quick}
                          </button>
                        )
                      )}
                    </div>
                    <select
                      aria-label="Country"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                    >
                      {(filters?.countries || ["Bangladesh", "India", "Pakistan"]).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {step === 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {[
                      { val: "right-hand-bat", label: "Right-Hand Batter", desc: "Classic right-handed stance" },
                      { val: "left-hand-bat", label: "Left-Hand Batter", desc: "Southpaw matchup disruptor" },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() => setBattingstyle(opt.val)}
                        className={`min-h-[84px] rounded-2xl border p-4 text-left transition ${
                          battingstyle === opt.val
                            ? "border-neongreen bg-neongreen/15 shadow-neon-green"
                            : "border-white/15 bg-white/5 hover:border-neongreen/50"
                        }`}
                      >
                        <div className="font-display font-bold text-sm">{opt.label}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-1">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {[
                        { val: "", label: "Don't Bowl" },
                        { val: "right-arm-fast-medium", label: "Right-Arm Pace" },
                        { val: "left-arm-fast-medium", label: "Left-Arm Pace" },
                        { val: "slow-left-arm-orthodox", label: "Left-Arm Spin" },
                        { val: "right-arm-offbreak", label: "Off-Spin" },
                        { val: "legbreak", label: "Leg-Spin" },
                      ].map((opt) => (
                        <button
                          key={opt.label}
                          type="button"
                          onClick={() => setBowlingstyle(opt.val)}
                          className={`min-h-[44px] rounded-xl px-4 py-2 text-xs font-hud font-bold border transition ${
                            bowlingstyle === opt.val
                              ? "bg-electriccyan text-void border-electriccyan shadow-neon-cyan"
                              : "bg-white/5 border-white/15 hover:border-electriccyan/60"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <select
                      aria-label="Bowling style"
                      value={bowlingstyle}
                      onChange={(e) => setBowlingstyle(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
                    >
                      <option value="">None / Does Not Bowl</option>
                      {(filters?.bowling_styles || []).map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {step === 3 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-hud uppercase text-electriccyan mb-1">Age (10–80)</label>
                      <input
                        type="number"
                        min={10}
                        max={80}
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        className="w-full min-h-[48px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 text-lg font-display font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-hud uppercase text-electriccyan mb-1">Gender</label>
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { val: "m" as const, label: "Male" },
                          { val: "f" as const, label: "Female" },
                        ].map((g) => (
                          <button
                            key={g.val}
                            type="button"
                            onClick={() => setGender(g.val)}
                            className={`min-h-[48px] rounded-xl border font-hud font-bold text-sm transition ${
                              gender === g.val
                                ? "bg-neongreen text-void border-neongreen"
                                : "bg-white/5 border-white/15"
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between gap-3">
                <MagneticButton variant="ghost" size="sm" disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />} onClick={goPrev}>
                  Back
                </MagneticButton>
                {step < STEPS.length - 1 ? (
                  <MagneticButton variant="cyan" size="md" icon={<ArrowRight className="h-4 w-4" />} onClick={goNext}>
                    Next Step
                  </MagneticButton>
                ) : (
                  <MagneticButton variant="primary" size="lg" icon={<Sparkles className="h-4 w-4" />} onClick={runScout}>
                    Reveal My Pro Lookalikes
                  </MagneticButton>
                )}
              </div>
            </HudPanel>
          </motion.div>
        </AnimatePresence>
      )}

      {/* "You Play Like..." Reveal */}
      {!loading && result && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="space-y-6"
        >
          <HudPanel accent="green" badge="SCOUTING COMPLETE">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <ConfidenceGauge role={result.predicted_role} confidence={result.confidence} />
              <div className="flex-1 space-y-2 text-center sm:text-left">
                <div className="text-xs font-display uppercase tracking-widest text-electriccyan">
                  YOU PLAY LIKE A...
                </div>
                <div className="font-display text-2xl sm:text-3xl font-black text-neongreen">
                  {result.predicted_role.toUpperCase()}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  Cluster #{result.cluster_id ?? 0} • {result.cluster_label}
                </p>
                <div className="pt-2">
                  <MagneticButton variant="ghost" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} onClick={resetQuiz}>
                    Retake Quiz
                  </MagneticButton>
                </div>
              </div>
            </div>
          </HudPanel>

          {result.similar_players && (
            <div className="space-y-3">
              <h2 className="font-display text-lg font-bold text-center">
                Top 3 Pro Cricketers You Most Resemble
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {result.similar_players.slice(0, 3).map(({ player, similarity }, idx) => (
                  <Link key={player.id} href={`/players/${player.id}`} className="block h-full">
                    <NeonCard glow={idx === 0 ? "green" : "cyan"} className="p-5 h-full flex flex-col items-center text-center gap-3">
                      <span className="text-[11px] font-display uppercase tracking-widest text-neongreen">
                        #{idx + 1} MATCH • {(similarity * 100).toFixed(0)}%
                      </span>
                      <PlayerAvatar name={player.fullname} imagePath={player.image_path} hasPhoto={player.has_photo} size="lg" />
                      <div>
                        <div className="font-display font-bold text-base">{player.fullname}</div>
                        <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                          {player.country_name} {player.age ? `• Age ${Math.round(player.age)}` : ""}
                        </div>
                      </div>
                      <RoleBadge role={player.position} />
                    </NeonCard>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
