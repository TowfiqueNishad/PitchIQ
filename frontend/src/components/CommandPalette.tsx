"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Command, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { useEffects } from "@/lib/effects";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { PlayerSummary } from "@/types/pitchiq";

const QUICK_PAGES = [
  { label: "Home — Floodlit Stadium", href: "/", keywords: "home hero 3d globe" },
  { label: "Role Predictor & Third Umpire Reveal", href: "/predict", keywords: "predict catboost shap csv" },
  { label: "Player Explorer (19,109 Players)", href: "/players", keywords: "players search filter" },
  { label: "Face-Off Mode (Compare)", href: "/compare", keywords: "compare vs radar" },
  { label: "Interactive Squad Builder XI", href: "/squad", keywords: "squad xi field drag" },
  { label: "Talent Scout Quiz", href: "/scout", keywords: "scout quiz amateur lookalike" },
  { label: "Model Insights & Global Map", href: "/insights", keywords: "insights charts roc auc globe" },
  { label: "Cricket AI Assistant", href: "/assistant", keywords: "assistant chat ai llm" },
  { label: "Developer API Docs", href: "/api-docs", keywords: "api docs swagger curl" },
];

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const router = useRouter();
  const { playSfx } = useEffects();
  const [query, setQuery] = useState("");
  const [players, setPlayers] = useState<PlayerSummary[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setPlayers([]);
      return;
    }
    const q = query.trim();
    if (q.length < 2) {
      setPlayers([]);
      return;
    }
    setLoading(true);
    const timer = setTimeout(() => {
      api
        .getPlayers({ q, page_size: 6 })
        .then((res) => setPlayers(res.items))
        .catch(() => setPlayers([]))
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(timer);
  }, [query, open]);

  const filteredPages = QUICK_PAGES.filter(
    (p) =>
      !query.trim() ||
      p.label.toLowerCase().includes(query.toLowerCase()) ||
      p.keywords.includes(query.toLowerCase())
  );

  const navigate = (href: string) => {
    playSfx("tick");
    onClose();
    router.push(href);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl hud-surface hud-brackets border-neongreen/50 shadow-neon-green overflow-hidden bg-void/95 text-floodlight"
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/10">
              <Search className="h-5 w-5 text-neongreen shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") onClose();
                  if (e.key === "Enter") {
                    if (players.length > 0) navigate(`/players/${players[0].id}`);
                    else if (filteredPages.length > 0) navigate(filteredPages[0].href);
                  }
                }}
                placeholder="Search 19,109 players or jump to any page..."
                className="flex-1 bg-transparent text-sm text-floodlight placeholder:text-slate-400 focus:outline-none"
              />
              <button
                onClick={onClose}
                aria-label="Close command palette"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
              {loading && (
                <div className="px-3 py-2 text-xs font-hud uppercase tracking-wider text-electriccyan animate-pulse">
                  Scanning player index...
                </div>
              )}

              {players.length > 0 && (
                <div>
                  <div className="px-3 pb-1.5 text-[10px] font-display uppercase tracking-widest text-neongreen">
                    Players
                  </div>
                  <div className="space-y-1">
                    {players.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => navigate(`/players/${p.id}`)}
                        className="w-full min-h-[44px] flex items-center justify-between gap-3 rounded-xl px-3 py-2 hover:bg-neongreen/10 text-left transition"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="sm" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{p.fullname}</div>
                            <div className="text-xs text-slate-400 truncate">
                              {p.country_name} {p.bowlingstyle ? `• ${p.bowlingstyle}` : ""}
                            </div>
                          </div>
                        </div>
                        <RoleBadge role={p.position} />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="px-3 pb-1.5 text-[10px] font-display uppercase tracking-widest text-electriccyan">
                  Quick Navigation
                </div>
                <div className="space-y-1">
                  {filteredPages.map((pg) => (
                    <button
                      key={pg.href}
                      onClick={() => navigate(pg.href)}
                      className="w-full min-h-[44px] flex items-center justify-between rounded-xl px-3 py-2 text-sm hover:bg-electriccyan/10 transition text-left"
                    >
                      <span>{pg.label}</span>
                      <ArrowRight className="h-4 w-4 text-electriccyan" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-4 py-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 font-hud">
              <span className="inline-flex items-center gap-1">
                <Command className="h-3 w-3 text-neongreen" /> Ctrl + K anywhere
              </span>
              <span>ESC to close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
