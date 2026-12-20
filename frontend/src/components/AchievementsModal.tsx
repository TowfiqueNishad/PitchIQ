"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Award, Lock, Trophy, X } from "lucide-react";
import { ACHIEVEMENTS, useAchievements } from "@/lib/achievements";

export function AchievementsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { unlocked, scoutCount, predictionsCount, totalXp } = useAchievements();
  const maxXp = ACHIEVEMENTS.reduce((s, a) => s + a.xp, 0);
  const pct = Math.round((totalXp / maxXp) * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Achievements and Leaderboard Progress"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg hud-surface hud-scanlines hud-brackets bg-void/95 text-floodlight border-neongreen/50 shadow-neon-green p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-6 w-6 text-neongreen" />
                <div>
                  <h2 className="font-display text-lg font-bold">Scout Badges &amp; XP</h2>
                  <p className="text-xs text-slate-400">Stored locally in your browser</p>
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Close achievements modal"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* XP Progress */}
            <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between text-xs font-hud">
                <span className="uppercase tracking-wider text-electriccyan">Total Scout XP</span>
                <span className="scoreboard-num text-neongreen font-bold">
                  {totalXp} / {maxXp} XP ({pct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-black/60 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-neongreen to-electriccyan transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 pt-1">
                <span>Predictions Run: {predictionsCount}</span>
                <span>Players Scouted: {scoutCount} / 10</span>
              </div>
            </div>

            {/* Badge Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[45vh] overflow-y-auto pr-1">
              {ACHIEVEMENTS.map((a) => {
                const isUnlocked = unlocked.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className={`rounded-xl border p-3.5 flex items-start gap-3 transition ${
                      isUnlocked
                        ? "border-neongreen/60 bg-neongreen/10"
                        : "border-white/10 bg-white/[0.02] opacity-60"
                    }`}
                  >
                    <div className="text-2xl leading-none mt-0.5">{a.icon}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs font-bold truncate">{a.title}</span>
                        {isUnlocked ? (
                          <Award className="h-3.5 w-3.5 text-neongreen shrink-0" />
                        ) : (
                          <Lock className="h-3 w-3 text-slate-500 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-300 mt-0.5">{a.description}</p>
                      <span className="inline-block mt-1 text-[10px] font-hud text-electriccyan">+{a.xp} XP</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
