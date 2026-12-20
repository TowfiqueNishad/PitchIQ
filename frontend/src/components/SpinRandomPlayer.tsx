"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Dices, ExternalLink, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { NeonCard } from "@/components/ui/NeonCard";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { PlayerSummary } from "@/types/pitchiq";

export function SpinRandomPlayer({ onSpinStateChange }: { onSpinStateChange?: (spinning: boolean) => void }) {
  const { playSfx, haptic } = useEffects();
  const { unlock } = useAchievements();
  const [spinning, setSpinning] = useState(false);
  const [player, setPlayer] = useState<PlayerSummary | null>(null);
  const [shockwave, setShockwave] = useState(0);

  const spin = async () => {
    if (spinning) return;
    setSpinning(true);
    onSpinStateChange?.(true);
    haptic(15);
    playSfx("clunk");

    try {
      // Ask for the real page count first so every player can come up.
      const first = await api.getPlayers({ page: 1, page_size: 24 });
      const randomPage = Math.floor(Math.random() * first.total_pages) + 1;
      const res = randomPage === 1 ? first : await api.getPlayers({ page: randomPage, page_size: 24 });
      const pick = res.items[Math.floor(Math.random() * res.items.length)];
      await new Promise((r) => setTimeout(r, 650));
      if (pick) {
        setPlayer(pick);
        setShockwave((k) => k + 1);
        playSfx("batCrack");
        unlock("spin_master");
      }
    } catch {
      // ignore
    } finally {
      setSpinning(false);
      onSpinStateChange?.(false);
    }
  };

  return (
    <div className="hud-surface hud-scanlines hud-brackets p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-display uppercase tracking-widest text-electriccyan">
            <Sparkles className="h-3.5 w-3.5" /> Discovery Engine
          </div>
          <h2 className="font-display text-lg font-bold mt-0.5">Spin the Ball — Random Player Reveal</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Spin the leather ball to surface a random cricketer from all 19,109 indexed profiles.
          </p>
        </div>

        <MagneticButton
          variant="cyan"
          loading={spinning}
          shockwaveKey={shockwave}
          icon={<Dices className="h-4 w-4" />}
          onClick={spin}
        >
          {spinning ? "Spinning..." : "Spin the Ball"}
        </MagneticButton>
      </div>

      <AnimatePresence mode="wait">
        {player && (
          <motion.div
            key={player.id}
            initial={{ opacity: 0, rotateY: -25, scale: 0.94 }}
            animate={{ opacity: 1, rotateY: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.35 }}
          >
            <NeonCard glow="cyan" className="p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <PlayerAvatar name={player.fullname} imagePath={player.image_path} hasPhoto={player.has_photo} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display font-bold text-base truncate">{player.fullname}</span>
                      <RoleBadge role={player.position} />
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      {player.country_name || "Unknown"}
                      {player.age ? ` • Age ${Math.round(player.age)}` : ""}
                      {player.battingstyle ? ` • ${player.battingstyle}` : ""}
                      {player.bowlingstyle ? ` • ${player.bowlingstyle}` : ""}
                    </p>
                    {player.predicted_role && (
                      <p className="text-xs font-hud text-neongreen mt-1">
                        CatBoost Prediction: {player.predicted_role} ({Math.round((player.confidence || 0) * 100)}%)
                      </p>
                    )}
                  </div>
                </div>
                <Link
                  href={`/players/${player.id}`}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-neongreen/15 border border-neongreen/50 px-4 py-2 text-xs font-display font-bold text-neongreen hover:bg-neongreen/25 transition shrink-0"
                >
                  Open Hologram Card <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </NeonCard>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
