"use client";

import React, { useState } from "react";
import { Check, Code2, Copy, ExternalLink } from "lucide-react";
import { API_BASE, SERVER_ORIGIN } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

const ENDPOINTS = [
  { method: "GET", path: "/players", desc: "Search, filter (country, role, age, batting/bowling style, source), sort & paginate 19,109 players." },
  { method: "GET", path: "/players/{id}", desc: "Full player profile, predicted role, 4-class probabilities, confidence, and TreeSHAP top features." },
  { method: "GET", path: "/players/{id}/similar?k=5", desc: "Nearest neighbours in the CatBoost preprocessed feature space + KMeans cluster." },
  { method: "POST", path: "/predict", desc: "Predict role, probabilities & TreeSHAP explanation from a raw player profile (optional similar pros)." },
  { method: "POST", path: "/predict/batch", desc: "Upload a CSV file (up to 1,000 rows) in the players CSV schema to score every row." },
  { method: "POST", path: "/compare", desc: "Compare 2 to 3 player IDs side-by-side with overlaid radar-chart metrics." },
  { method: "POST", path: "/squad/analyze", desc: "Analyze an 11-player XI for role balance, pace/spin mix, left/right mix, weaknesses & replacements." },
  { method: "GET", path: "/teams", desc: "List all 78 teams (optional national_only=true) with player counts." },
  { method: "GET", path: "/teams/{id}", desc: "Team details, role breakdown, and top players." },
  { method: "GET", path: "/insights", desc: "Aggregated dataset distributions + all 12 notebook classifier metrics & figure URLs." },
  { method: "POST", path: "/assistant/chat", desc: "Grounded LLM Cricket Assistant with strict tool calling (enabled when LLM_API_KEY is set)." },
  { method: "GET", path: "/health", desc: "Service health, DB counts, model status, and assistant availability." },
];

export default function ApiDocsPage() {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  const curlExample = `curl -X POST "${API_BASE}/predict" \\
  -H "Content-Type: application/json" \\
  -d '{
    "country_name": "Bangladesh",
    "battingstyle": "left-hand-bat",
    "bowlingstyle": "slow-left-arm-orthodox",
    "age": 24,
    "gender": "m",
    "include_similar": true
  }'`;

  const copySnippet = () => {
    navigator.clipboard.writeText(curlExample);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t("apiDocsTitle")}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t("apiDocsSubtitle")}</p>
        </div>
        <a
          href={`${SERVER_ORIGIN}/docs`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-amberboard hover:bg-amber-400 text-pitch-950 font-bold text-sm px-4 py-2.5 self-start transition"
        >
          Open Swagger UI <ExternalLink className="h-4 w-4" />
        </a>
      </div>

      {/* Base URL & Auth Info */}
      <div className="stadium-card p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <div className="font-mono uppercase text-amberboard font-bold">Base URL</div>
          <code className="block mt-1 font-mono text-sm break-all">{API_BASE}</code>
        </div>
        <div>
          <div className="font-mono uppercase text-amberboard font-bold">Rate Limiting</div>
          <p className="mt-1 text-[var(--text-secondary)]">120 requests/minute per IP via SlowAPI (20/min for batch CSV).</p>
        </div>
        <div>
          <div className="font-mono uppercase text-amberboard font-bold">Optional Auth</div>
          <p className="mt-1 text-[var(--text-secondary)]">
            Pass <code>X-API-Key</code> header if <code>PITCHIQ_API_KEY</code> is set in backend <code>.env</code>.
          </p>
        </div>
      </div>

      {/* Endpoint Catalog */}
      <div className="stadium-card overflow-hidden">
        <div className="bg-pitch-950 text-amberboard px-5 py-3 font-bold text-sm flex items-center gap-2">
          <Code2 className="h-4 w-4" /> REST Endpoints (/api/v1)
        </div>
        <div className="divide-y divide-[var(--border-subtle)]">
          {ENDPOINTS.map((ep) => (
            <div key={ep.path} className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <span
                className={`inline-flex justify-center w-16 shrink-0 rounded-lg px-2 py-1 text-xs font-mono font-bold ${
                  ep.method === "GET"
                    ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"
                    : "bg-amberboard/20 text-amber-800 dark:text-amberboard"
                }`}
              >
                {ep.method}
              </span>
              <code className="font-mono text-sm font-semibold min-w-[210px]">{ep.path}</code>
              <span className="text-xs text-[var(--text-secondary)]">{ep.desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Quickstart cURL */}
      <div className="stadium-card p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm">Quick Example: Predict Role + TreeSHAP + Similar Pros</h2>
          <button
            onClick={copySnippet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-semibold hover:border-amberboard"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Copied" : "Copy cURL"}
          </button>
        </div>
        <pre
          tabIndex={0}
          aria-label="Example cURL request"
          className="rounded-xl bg-pitch-950 text-emerald-200 p-4 text-xs overflow-x-auto font-mono leading-relaxed"
        >
          {curlExample}
        </pre>
      </div>
    </div>
  );
}
