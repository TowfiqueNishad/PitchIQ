"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, LayoutGrid, List, Search, SlidersHorizontal } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { NeonCard } from "@/components/ui/NeonCard";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { FilterOptions, PaginatedPlayers } from "@/types/pitchiq";

function ExplorerContent() {
  const { t } = useI18n();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get("q") || "");
  const [country, setCountry] = useState(searchParams.get("country") || "");
  const [role, setRole] = useState("");
  const [battingstyle, setBattingstyle] = useState("");
  const [bowlingstyle, setBowlingstyle] = useState("");
  const [source, setSource] = useState("");
  const [sortBy, setSortBy] = useState("fullname");
  const [sortOrder, setSortOrder] = useState("asc");
  const [page, setPage] = useState(1);
  const [view, setView] = useState<"grid" | "table">("grid");

  const [filters, setFilters] = useState<FilterOptions | null>(null);
  const [data, setData] = useState<PaginatedPlayers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.getFilterOptions().then(setFilters).catch(() => {});
  }, []);

  useEffect(() => {
    const paramCountry = searchParams.get("country");
    if (paramCountry) setCountry(paramCountry);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    const timer = setTimeout(() => {
      api
        .getPlayers({
          q,
          country,
          role,
          battingstyle,
          bowlingstyle,
          source,
          sort_by: sortBy,
          sort_order: sortOrder,
          page,
          page_size: 24,
        })
        .then((res) => {
          if (active) setData(res);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Failed to load players.");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, country, role, battingstyle, bowlingstyle, source, sortBy, sortOrder, page]);

  const resetFilters = () => {
    setQ("");
    setCountry("");
    setRole("");
    setBattingstyle("");
    setBowlingstyle("");
    setSource("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight">{t("explorerTitle")}</h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">{t("explorerSubtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setView("grid")}
            aria-label="Card grid view"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border ${
              view === "grid"
                ? "bg-neongreen/15 text-neongreen border-neongreen/60"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setView("table")}
            aria-label="Table view"
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border ${
              view === "table"
                ? "bg-electriccyan/15 text-electriccyan border-electriccyan/60"
                : "border-[var(--border-subtle)] text-[var(--text-secondary)]"
            }`}
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="hud-surface p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2 flex items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3">
            <Search className="h-4 w-4 text-neongreen shrink-0" />
            <input
              type="text"
              aria-label="Search players"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, country, or bowling style..."
              className="w-full min-h-[44px] bg-transparent px-2.5 text-sm focus:outline-none"
            />
          </div>

          <select
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by country"
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
          >
            <option value="">All Countries</option>
            {filters?.countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by role"
            className="min-h-[44px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-sm"
          >
            <option value="">All Roles</option>
            {["Batsman", "Bowler", "Allrounder", "Wicketkeeper"].map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 items-center">
          <select
            aria-label="Filter by batting style"
            value={battingstyle}
            onChange={(e) => {
              setBattingstyle(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-xs"
          >
            <option value="">Batting: Any</option>
            {filters?.batting_styles.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by bowling style"
            value={bowlingstyle}
            onChange={(e) => {
              setBowlingstyle(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-xs"
          >
            <option value="">Bowling: Any</option>
            <option value="pace">Pace (All Fast)</option>
            <option value="spin">Spin (All Spin)</option>
            {filters?.bowling_styles.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by data source"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-xs"
          >
            <option value="">Source: Both</option>
            <option value="sportmonks">Sportmonks (17,385)</option>
            <option value="cricinfo">ESPNcricinfo (1,724)</option>
          </select>

          <select
            aria-label="Sort players"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(":");
              setSortBy(sb);
              setSortOrder(so);
              setPage(1);
            }}
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 text-xs"
          >
            <option value="fullname:asc">Name (A → Z)</option>
            <option value="fullname:desc">Name (Z → A)</option>
            <option value="confidence:desc">ML Confidence (High)</option>
            <option value="age:asc">Age (Youngest)</option>
            <option value="age:desc">Age (Oldest)</option>
          </select>

          <button
            onClick={resetFilters}
            className="min-h-[40px] rounded-xl border border-[var(--border-subtle)] hover:border-neongreen px-3 text-xs font-hud font-bold flex items-center justify-center gap-1.5"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-electriccyan" /> Reset
          </button>
        </div>
      </div>

      {data && (
        <div className="flex items-center justify-between text-xs font-hud text-[var(--text-secondary)]">
          <span>
            Showing <strong className="text-[var(--text-primary)]">{data.items.length}</strong> of{" "}
            <strong className="text-neongreen">{data.total.toLocaleString()}</strong> players
          </span>
          <span>
            Page {data.page} / {data.total_pages}
          </span>
        </div>
      )}

      {loading && <CricketBallLoader label={t("loading")} />}
      {error && <div className="hud-surface p-6 text-sm text-cricketred">{error}</div>}

      {!loading && data && data.items.length === 0 && (
        <div className="hud-surface p-12 text-center text-[var(--text-secondary)]">{t("noResults")}</div>
      )}

      {!loading && data && data.items.length > 0 && view === "grid" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.items.map((p) => (
            <NeonCard
              key={p.id}
              glow="green"
              className="p-4 flex flex-col justify-between gap-3"
              backContent={
                <div className="space-y-2 text-xs">
                  <div className="font-display font-bold text-neongreen">{p.fullname} — Probabilities</div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {Object.entries(p.probabilities || {}).map(([roleName, prob]) => (
                      <div key={roleName} className="rounded-lg bg-white/5 px-2.5 py-1.5 flex justify-between">
                        <span>{roleName}</span>
                        <span className="font-hud font-bold text-electriccyan">{(prob * 100).toFixed(0)}%</span>
                      </div>
                    ))}
                  </div>
                  <Link
                    href={`/players/${p.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2 inline-block text-neongreen font-display font-bold underline"
                  >
                    Open Full Hologram Dossier →
                  </Link>
                </div>
              }
            >
              <div className="space-y-3">
                <Link href={`/players/${p.id}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-3.5 group">
                  <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="md" />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm group-hover:text-neongreen transition truncate">
                      {p.fullname}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] truncate">
                      {p.country_name || "Unknown"} {p.age ? `• Age ${Math.round(p.age)}` : ""}
                    </div>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  <RoleBadge role={p.position} />
                  {p.predicted_role && (
                    <span className="text-[11px] font-hud text-electriccyan">
                      ML: {p.predicted_role} ({Math.round((p.confidence || 0) * 100)}%)
                    </span>
                  )}
                </div>

                <div className="text-xs text-[var(--text-secondary)] flex items-center justify-between border-t border-[var(--border-subtle)] pt-2">
                  <span className="truncate">{p.battingstyle || "Bat: N/A"}</span>
                  <span className="truncate ml-2">{p.bowlingstyle || "No bowling"}</span>
                </div>
              </div>
            </NeonCard>
          ))}
        </div>
      )}

      {!loading && data && data.items.length > 0 && view === "table" && (
        <div className="hud-surface overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-void text-neongreen text-xs font-display uppercase">
              <tr>
                <th className="px-4 py-3">Player</th>
                <th className="px-4 py-3">Country</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">ML Prediction</th>
                <th className="px-4 py-3">Batting</th>
                <th className="px-4 py-3">Bowling</th>
                <th className="px-4 py-3">Age</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {data.items.map((p) => (
                <tr key={p.id} className="hover:bg-neongreen/5">
                  <td className="px-4 py-2.5">
                    <Link href={`/players/${p.id}`} className="flex items-center gap-2.5 font-semibold hover:text-neongreen">
                      <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="sm" />
                      <span>{p.fullname}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-2.5">{p.country_name || "—"}</td>
                  <td className="px-4 py-2.5">
                    <RoleBadge role={p.position} />
                  </td>
                  <td className="px-4 py-2.5 font-hud text-xs text-electriccyan">
                    {p.predicted_role} ({Math.round((p.confidence || 0) * 100)}%)
                  </td>
                  <td className="px-4 py-2.5 text-xs">{p.battingstyle || "—"}</td>
                  <td className="px-4 py-2.5 text-xs">{p.bowlingstyle || "—"}</td>
                  <td className="px-4 py-2.5 font-mono text-xs">{p.age ? Math.round(p.age) : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && data.total_pages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="min-h-[44px] flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-hud font-bold disabled:opacity-40 hover:border-neongreen"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="text-sm scoreboard-num text-neongreen">
            {page} / {data.total_pages}
          </span>
          <button
            disabled={page >= data.total_pages}
            onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
            className="min-h-[44px] flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-sm font-hud font-bold disabled:opacity-40 hover:border-neongreen"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function PlayersPage() {
  return (
    <Suspense fallback={<CricketBallLoader label="Loading Explorer..." />}>
      <ExplorerContent />
    </Suspense>
  );
}
