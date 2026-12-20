"use client";

import React from "react";

export function CricketBallLoader({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-12" role="status" aria-live="polite">
      <svg
        viewBox="0 0 64 64"
        className="h-12 w-12 animate-cricket-spin drop-shadow-[0_0_12px_rgba(200,16,46,0.55)]"
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="28" fill="#C8102E" stroke="#F5B700" strokeWidth="2.5" />
        <path
          d="M14 16 C26 28, 36 38, 48 50"
          stroke="#F8FAFC"
          strokeWidth="2.5"
          strokeDasharray="4 3"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M18 12 C30 24, 40 34, 52 46"
          stroke="#F5B700"
          strokeWidth="1.8"
          strokeDasharray="3 4"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
      <p className="text-sm font-medium text-[var(--text-secondary)]">{label}</p>
    </div>
  );
}
