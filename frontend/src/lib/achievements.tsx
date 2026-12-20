"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Award, X } from "lucide-react";
import { useEffects } from "@/lib/effects";

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: string;
  xp: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: "first_prediction",
    title: "First Prediction",
    description: "Run your first CatBoost role prediction.",
    icon: "⚡",
    xp: 100,
  },
  {
    id: "built_xi",
    title: "Built an XI",
    description: "Assemble and analyze a full 11-player Squad.",
    icon: "🏟️",
    xp: 200,
  },
  {
    id: "scouted_10",
    title: "Scouted 10 Players",
    description: "Inspect 10 player profiles or Talent Scout runs.",
    icon: "🔭",
    xp: 250,
  },
  {
    id: "spin_master",
    title: "Spin the Ball",
    description: "Discover a random cricketer using Spin the Ball.",
    icon: "🏏",
    xp: 75,
  },
  {
    id: "face_off",
    title: "Face-Off Analyst",
    description: "Run a head-to-head player Face-Off comparison.",
    icon: "⚔️",
    xp: 125,
  },
  {
    id: "globe_trotter",
    title: "Globe Trotter",
    description: "Explore a cricket nation from the 3D Global Map.",
    icon: "🌍",
    xp: 150,
  },
];

interface ProgressState {
  unlocked: string[];
  scoutCount: number;
  predictionsCount: number;
}

interface AchievementsCtx {
  unlocked: string[];
  scoutCount: number;
  predictionsCount: number;
  totalXp: number;
  unlock: (id: string) => void;
  recordScout: () => void;
  recordPrediction: () => void;
}

const AchievementsContext = createContext<AchievementsCtx>({
  unlocked: [],
  scoutCount: 0,
  predictionsCount: 0,
  totalXp: 0,
  unlock: () => {},
  recordScout: () => {},
  recordPrediction: () => {},
});

const STORAGE_KEY = "pitchiq-achievements-v1";

export function AchievementsProvider({ children }: { children: React.ReactNode }) {
  const { playSfx } = useEffects();
  const [state, setState] = useState<ProgressState>({
    unlocked: [],
    scoutCount: 0,
    predictionsCount: 0,
  });
  const [toast, setToast] = useState<AchievementDef | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ProgressState;
        setState({
          unlocked: Array.isArray(parsed.unlocked) ? parsed.unlocked : [],
          scoutCount: Number(parsed.scoutCount) || 0,
          predictionsCount: Number(parsed.predictionsCount) || 0,
        });
      }
    } catch {
      // ignore corrupt storage
    }
  }, []);

  const persist = (next: ProgressState) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  };

  const unlock = useCallback(
    (id: string) => {
      setState((prev) => {
        if (prev.unlocked.includes(id)) return prev;
        const next: ProgressState = { ...prev, unlocked: [...prev.unlocked, id] };
        persist(next);
        const def = ACHIEVEMENTS.find((a) => a.id === id);
        if (def) {
          setToast(def);
          playSfx("cheer");
          setTimeout(() => setToast((cur) => (cur?.id === def.id ? null : cur)), 4200);
        }
        return next;
      });
    },
    [playSfx]
  );

  const recordScout = useCallback(() => {
    setState((prev) => {
      const count = prev.scoutCount + 1;
      const shouldUnlock = count >= 10 && !prev.unlocked.includes("scouted_10");
      const next: ProgressState = {
        ...prev,
        scoutCount: count,
        unlocked: shouldUnlock ? [...prev.unlocked, "scouted_10"] : prev.unlocked,
      };
      persist(next);
      if (shouldUnlock) {
        const def = ACHIEVEMENTS.find((a) => a.id === "scouted_10");
        if (def) {
          setToast(def);
          playSfx("cheer");
          setTimeout(() => setToast((cur) => (cur?.id === def.id ? null : cur)), 4200);
        }
      }
      return next;
    });
  }, [playSfx]);

  const recordPrediction = useCallback(() => {
    setState((prev) => {
      const count = prev.predictionsCount + 1;
      const shouldUnlock = !prev.unlocked.includes("first_prediction");
      const next: ProgressState = {
        ...prev,
        predictionsCount: count,
        unlocked: shouldUnlock ? [...prev.unlocked, "first_prediction"] : prev.unlocked,
      };
      persist(next);
      if (shouldUnlock) {
        const def = ACHIEVEMENTS.find((a) => a.id === "first_prediction");
        if (def) {
          setToast(def);
          playSfx("cheer");
          setTimeout(() => setToast((cur) => (cur?.id === def.id ? null : cur)), 4200);
        }
      }
      return next;
    });
  }, [playSfx]);

  const totalXp = state.unlocked.reduce(
    (sum, id) => sum + (ACHIEVEMENTS.find((a) => a.id === id)?.xp || 0),
    0
  );

  return (
    <AchievementsContext.Provider
      value={{
        unlocked: state.unlocked,
        scoutCount: state.scoutCount,
        predictionsCount: state.predictionsCount,
        totalXp,
        unlock,
        recordScout,
        recordPrediction,
      }}
    >
      {children}

      {/* Neon Achievement Unlock Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -32, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -24, scale: 0.92 }}
            className="fixed top-5 right-5 z-[80] max-w-sm rounded-2xl bg-void/95 border border-neongreen/70 shadow-neon-green px-4 py-3.5 text-floodlight backdrop-blur-xl flex items-center gap-3.5"
            role="status"
            aria-live="polite"
          >
            <div className="h-11 w-11 rounded-xl bg-neongreen/15 border border-neongreen/50 flex items-center justify-center text-xl shrink-0">
              {toast.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-display uppercase tracking-widest text-neongreen">
                <Award className="h-3.5 w-3.5" /> Achievement Unlocked • +{toast.xp} XP
              </div>
              <div className="font-display font-bold text-sm truncate mt-0.5">{toast.title}</div>
              <div className="text-xs text-slate-300 truncate">{toast.description}</div>
            </div>
            <button
              onClick={() => setToast(null)}
              aria-label="Dismiss achievement notification"
              className="text-slate-400 hover:text-white p-1"
            >
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </AchievementsContext.Provider>
  );
}

export const useAchievements = () => useContext(AchievementsContext);
