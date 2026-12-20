"use client";

import React from "react";
import { motion } from "framer-motion";

interface ConfidenceGaugeProps {
  role: string;
  confidence: number; // 0..1
}

export function ConfidenceGauge({ role, confidence }: ConfidenceGaugeProps) {
  const pct = Math.round(confidence * 1000) / 10;
  const radius = 72;
  const circumference = Math.PI * radius;
  const offset = circumference * (1 - Math.min(1, Math.max(0, confidence)));

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative w-52 h-32 flex items-end justify-center">
        <svg viewBox="0 0 180 104" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="neonGaugeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#39FF88" />
              <stop offset="100%" stopColor="#00E5FF" />
            </linearGradient>
          </defs>
          {/* Outer hologram dashed ring */}
          <path
            d="M 10 92 A 80 80 0 0 1 170 92"
            fill="none"
            stroke="#00E5FF"
            strokeOpacity="0.28"
            strokeWidth="2"
            strokeDasharray="4 6"
          />
          <path
            d="M 18 92 A 72 72 0 0 1 162 92"
            fill="none"
            stroke="currentColor"
            className="text-pitch-800/25 dark:text-white/10"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <motion.path
            d="M 18 92 A 72 72 0 0 1 162 92"
            fill="none"
            stroke="url(#neonGaugeGrad)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 0.9, ease: "easeOut" }}
            style={{ filter: "drop-shadow(0 0 10px rgba(57,255,136,0.65))" }}
          />
        </svg>
        <div className="absolute bottom-1 text-center">
          <div className="text-3xl font-black scoreboard-num text-neongreen">{pct}%</div>
          <div className="text-[10px] font-hud uppercase tracking-[0.2em] text-electriccyan">
            Hologram Ring
          </div>
        </div>
      </div>
      <div className="mt-2 font-display text-xl font-extrabold tracking-wide text-floodlight dark:text-floodlight text-[var(--text-primary)]">
        {role}
      </div>
    </div>
  );
}
