"use client";

import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, Image as ImageIcon, X } from "lucide-react";
import { api, SERVER_ORIGIN } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import type { InsightsData } from "@/types/pitchiq";

const ROLE_COLORS: Record<string, string> = {
  Batsman: "#22C55E",
  Bowler: "#C8102E",
  Allrounder: "#F5B700",
  Wicketkeeper: "#38BDF8",
};

export default function InsightsPage() {
  const { t } = useI18n();
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ title: string; url: string } | null>(null);

  useEffect(() => {
    api
      .getInsights()
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load insights."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <CricketBallLoader label="Loading model & dataset analytics..." />;
  if (error || !data) {
    return <div className="stadium-card p-6 text-cricketred text-sm">{error || "Unavailable"}</div>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t("insightsTitle")}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t("insightsSubtitle")}</p>
      </div>

      {/* Summary Scoreboard */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stadium-card p-4">
          <div className="text-xs uppercase text-[var(--text-secondary)]">Best Classifier</div>
          <div className="text-2xl font-black text-amberboard mt-1">{data.summary.best_model}</div>
          <div className="text-xs text-[var(--text-secondary)]">Depth 6 + SMOTE</div>
        </div>
        <div className="stadium-card p-4">
          <div className="text-xs uppercase text-[var(--text-secondary)]">Test Accuracy</div>
          <div className="text-2xl font-black scoreboard-num mt-1">
            {(data.summary.test_accuracy * 100).toFixed(2)}%
          </div>
          <div className="text-xs text-[var(--text-secondary)]">
            Baseline {(data.summary.baseline_accuracy * 100).toFixed(2)}%
          </div>
        </div>
        <div className="stadium-card p-4">
          <div className="text-xs uppercase text-[var(--text-secondary)]">Macro ROC AUC</div>
          <div className="text-2xl font-black scoreboard-num text-emerald-700 dark:text-emerald-400 mt-1">
            {data.summary.test_roc_auc_macro.toFixed(4)}
          </div>
          <div className="text-xs text-[var(--text-secondary)]">0.698 on unseen Cricinfo</div>
        </div>
        <div className="stadium-card p-4">
          <div className="text-xs uppercase text-[var(--text-secondary)]">Total Indexed</div>
          <div className="text-2xl font-black scoreboard-num mt-1">
            {data.summary.total_players.toLocaleString()}
          </div>
          <div className="text-xs text-[var(--text-secondary)]">
            {data.summary.total_countries} countries • {data.summary.total_teams} teams
          </div>
        </div>
      </div>

      {/* 12-Model Performance Comparison */}
      <div className="stadium-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="h-5 w-5 text-amberboard" />
          <h2 className="text-lg font-bold">12-Model Test Benchmark (CSE422 Notebook)</h2>
        </div>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.model_comparison} margin={{ bottom: 55, left: 4, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
              <XAxis dataKey="model" angle={-28} textAnchor="end" interval={0} tick={{ fontSize: 10 }} />
              <YAxis domain={[0, 0.75]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend verticalAlign="top" />
              <Bar dataKey="roc_auc_macro" name="Macro ROC AUC" fill="#F5B700" radius={[4, 4, 0, 0]} />
              <Bar dataKey="accuracy" name="Accuracy" fill="#22C55E" radius={[4, 4, 0, 0]} />
              <Bar dataKey="f1_macro" name="Macro F1" fill="#38BDF8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Roles by Top Countries & Age Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="stadium-card p-6">
          <h2 className="text-base font-bold mb-4">Roles by Top 12 Countries</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.roles_by_country} margin={{ bottom: 40 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis dataKey="country" angle={-25} textAnchor="end" interval={0} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend verticalAlign="top" />
                <Bar dataKey="Batsman" stackId="a" fill={ROLE_COLORS.Batsman} />
                <Bar dataKey="Bowler" stackId="a" fill={ROLE_COLORS.Bowler} />
                <Bar dataKey="Allrounder" stackId="a" fill={ROLE_COLORS.Allrounder} />
                <Bar dataKey="Wicketkeeper" stackId="a" fill={ROLE_COLORS.Wicketkeeper} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="stadium-card p-6">
          <h2 className="text-base font-bold mb-4">Age Distribution (Valid DOBs)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.age_distribution}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Players" fill="#F5B700" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bowling Styles & Feature Importance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="stadium-card p-6">
          <h2 className="text-base font-bold mb-4">Top 10 Bowling Styles</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.bowling_styles} layout="vertical" margin={{ left: 30 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="bowling_style" width={145} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#C8102E" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="stadium-card p-6">
          <h2 className="text-base font-bold mb-4">Permutation Feature Importance (Notebook)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.feature_importance.slice(0, 10)} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
                <XAxis type="number" tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="feature" width={125} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="importance" radius={[0, 6, 6, 0]}>
                  {data.feature_importance.slice(0, 10).map((f) => (
                    <Cell key={f.feature} fill={f.importance >= 0.01 ? "#F5B700" : "#22C55E"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Notebook Figures Gallery */}
      {data.figures.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <ImageIcon className="h-5 w-5 text-amberboard" />
            <h2 className="text-lg font-bold">Original CSE422 Notebook Figures</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {data.figures.map((fig) => (
              <button
                key={fig.filename}
                onClick={() => setLightbox({ title: fig.title, url: `${SERVER_ORIGIN}${fig.url}` })}
                className="stadium-card overflow-hidden text-left hover:border-amberboard/60 transition group"
              >
                <div className="aspect-[16/10] bg-white p-2 flex items-center justify-center overflow-hidden">
                  <img
                    src={`${SERVER_ORIGIN}${fig.url}`}
                    alt={fig.title}
                    loading="lazy"
                    className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform"
                  />
                </div>
                <div className="px-4 py-2.5 text-xs font-semibold">{fig.title}</div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightbox(null)}
        >
          <div
            className="max-w-4xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-pitch-950 text-white px-5 py-3 flex items-center justify-between">
              <span className="font-bold text-sm">{lightbox.title}</span>
              <button onClick={() => setLightbox(null)} aria-label="Close figure">
                <X className="h-5 w-5 text-amberboard" />
              </button>
            </div>
            <div className="p-4 flex justify-center max-h-[80vh] overflow-auto">
              <img src={lightbox.url} alt={lightbox.title} className="max-w-full h-auto" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
