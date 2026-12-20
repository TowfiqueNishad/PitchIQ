"use client";

import React from "react";

const ROLE_STYLES: Record<string, string> = {
  Batsman: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border-emerald-500/30",
  Bowler: "bg-cricketred/15 text-cricketred dark:text-rose-300 border-cricketred/30",
  Allrounder: "bg-amberboard/20 text-amber-800 dark:text-amberboard border-amberboard/40",
  Wicketkeeper: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
};

export function RoleBadge({ role, subtle = false }: { role: string; subtle?: boolean }) {
  const style = ROLE_STYLES[role] || "bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style} ${
        subtle ? "opacity-85" : ""
      }`}
    >
      {role}
    </span>
  );
}
