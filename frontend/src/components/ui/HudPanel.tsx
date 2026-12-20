"use client";

import React from "react";

interface HudPanelProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  badge?: string;
  accent?: "green" | "cyan" | "red";
  className?: string;
}

export function HudPanel({
  children,
  title,
  subtitle,
  badge,
  accent = "green",
  className = "",
}: HudPanelProps) {
  const lineGradient =
    accent === "cyan"
      ? "from-transparent via-electriccyan to-transparent"
      : accent === "red"
      ? "from-transparent via-cricketred to-transparent"
      : "from-transparent via-neongreen to-transparent";

  return (
    <section className={`hud-surface hud-scanlines hud-brackets overflow-hidden ${className}`}>
      {/* Thin animated data line across top edge */}
      <div className="relative h-[2px] w-full overflow-hidden bg-white/5" aria-hidden="true">
        <div className={`h-full w-1/2 bg-gradient-to-r ${lineGradient} animate-data-line opacity-80`} />
      </div>

      <div className="relative z-10 p-5 sm:p-6">
        {(title || badge) && (
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              {title && <h2 className="font-display text-base sm:text-lg font-bold tracking-wide">{title}</h2>}
              {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
            </div>
            {badge && (
              <span className="rounded-full border border-electriccyan/40 bg-electriccyan/10 px-2.5 py-0.5 text-[11px] font-hud font-bold uppercase tracking-widest text-electriccyan">
                {badge}
              </span>
            )}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
