"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toPng } from "html-to-image";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowLeft, Download, GitCompareArrows, Layers, Sparkles } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { downloadPlayerCardPng } from "@/lib/exportCard";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { NeonCard } from "@/components/ui/NeonCard";
import { HudPanel } from "@/components/ui/HudPanel";
import { CricketBallLoader } from "@/components/CricketBallLoader";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { PlayerDetail, SimilarPlayersResponse } from "@/types/pitchiq";

export default function PlayerDetailPage() {
  const params = useParams<{ id: string }>();
  const { t } = useI18n();
  const { playSfx } = useEffects();
  const { recordScout } = useAchievements();
  const playerId = Number(params.id);

  const hologramRef = useRef<HTMLDivElement>(null);
  const [player, setPlayer] = useState<PlayerDetail | null>(null);
  const [similar, setSimilar] = useState<SimilarPlayersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!playerId) return;
    setLoading(true);
    setError(null);
    Promise.all([api.getPlayer(playerId), api.getSimilarPlayers(playerId, 6)])
      .then(([detail, sim]) => {
        setPlayer(detail);
        setSimilar(sim);
        recordScout();
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Player not found."))
      .finally(() => setLoading(false));
  }, [playerId, recordScout]);

  const handleSharePng = async () => {
    if (!player) return;
    setExporting(true);
    playSfx("batCrack");
    try {
      if (hologramRef.current) {
        const dataUrl = await toPng(hologramRef.current, {
          cacheBust: true,
          backgroundColor: "#05070A",
          pixelRatio: 2,
        });
        const a = document.createElement("a");
        a.download = `pitchiq-hologram-${player.fullname.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
        a.href = dataUrl;
        a.click();
      } else {
        downloadPlayerCardPng(player);
      }
    } catch {
      // Fallback to canvas card generator if external avatar CORS taints DOM export
      downloadPlayerCardPng(player);
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <CricketBallLoader label="Projecting Hologram Player Card..." />;
  if (error || !player) {
    return (
      <HudPanel title="Player Not Found" accent="red">
        <p className="text-cricketred font-semibold text-sm">{error || "Player not found."}</p>
        <Link href="/players" className="mt-3 inline-flex items-center gap-1.5 text-sm text-neongreen underline">
          <ArrowLeft className="h-4 w-4" /> Back to Explorer
        </Link>
      </HudPanel>
    );
  }

  const radarData = [
    { metric: "Batsman", value: Math.round((player.probabilities.Batsman || 0) * 100) },
    { metric: "Bowler", value: Math.round((player.probabilities.Bowler || 0) * 100) },
    { metric: "Allrounder", value: Math.round((player.probabilities.Allrounder || 0) * 100) },
    { metric: "Keeper", value: Math.round((player.probabilities.Wicketkeeper || 0) * 100) },
    { metric: "Age Index", value: player.age ? Math.min(100, Math.max(0, Math.round(((player.age - 15) / 30) * 100))) : 50 },
    { metric: "Bowling Flag", value: player.bowlingstyle ? 95 : 15 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/players"
          className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-hud font-semibold text-[var(--text-secondary)] hover:text-neongreen"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Explorer
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href={`/compare?ids=${player.id}`}
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-electriccyan/50 bg-electriccyan/10 hover:bg-electriccyan/20 px-4 py-2 text-xs font-display font-bold text-electriccyan transition"
          >
            <GitCompareArrows className="h-4 w-4" /> Face-Off Compare
          </Link>
          <MagneticButton
            variant="primary"
            size="sm"
            loading={exporting}
            icon={<Download className="h-4 w-4" />}
            onClick={handleSharePng}
          >
            {t("exportCard")}
          </MagneticButton>
        </div>
      </div>

      {/* Rotating 3D Hologram Player Card (exportable via html-to-image) */}
      <NeonCard glow="cyan" className="p-0 overflow-hidden">
        <div
          ref={hologramRef}
          className="relative bg-void/95 bg-pitch-stripes text-floodlight p-6 sm:p-8"
        >
          <div className="pointer-events-none absolute inset-0 bg-stadium-glow opacity-75" />
          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 text-[11px] font-display uppercase tracking-[0.25em] text-electriccyan">
                <Sparkles className="h-3.5 w-3.5" /> PITCHIQ HOLOGRAM DOSSIER • #{player.id}
              </div>

              <div className="flex items-center gap-5">
                <PlayerAvatar name={player.fullname} imagePath={player.image_path} hasPhoto={player.has_photo} size="xl" />
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <RoleBadge role={player.position} />
                    {player.predicted_role && (
                      <span className="rounded-full bg-neongreen/15 border border-neongreen/50 text-neongreen px-2.5 py-0.5 text-xs font-hud font-bold">
                        ML: {player.predicted_role} ({Math.round((player.confidence || 0) * 100)}%)
                      </span>
                    )}
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-hud text-electriccyan">
                      {player.source}
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight">
                    {player.fullname}
                  </h1>
                  <p className="text-sm text-slate-300 mt-1">
                    {player.country_name || "Unknown"} • {player.continent_name || "Unknown"}
                    {player.age ? ` • Age ${Math.round(player.age)}` : ""}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-2">
                <div className="rounded-xl bg-white/5 border border-neongreen/25 p-3">
                  <div className="text-neongreen font-hud uppercase">Batting</div>
                  <div className="font-semibold mt-0.5 truncate">{player.battingstyle || "Unknown"}</div>
                </div>
                <div className="rounded-xl bg-white/5 border border-electriccyan/25 p-3">
                  <div className="text-electriccyan font-hud uppercase">Bowling</div>
                  <div className="font-semibold mt-0.5 truncate">{player.bowlingstyle || "None"}</div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/15 p-3">
                  <div className="text-slate-400 font-hud uppercase">Gender</div>
                  <div className="font-semibold mt-0.5">
                    {player.gender === "f" ? "Female" : player.gender === "m" ? "Male" : "N/A"}
                  </div>
                </div>
                <div className="rounded-xl bg-white/5 border border-white/15 p-3">
                  <div className="text-electriccyan font-hud uppercase flex items-center gap-1">
                    <Layers className="h-3 w-3" /> Cluster
                  </div>
                  <div className="font-semibold mt-0.5 truncate">#{player.cluster_id ?? 0}</div>
                </div>
              </div>
            </div>

            {/* Embedded Neon Radar inside Hologram Card */}
            <div className="lg:col-span-5 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radarData}>
                  <PolarGrid stroke="rgba(0,229,255,0.25)" />
                  <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: "#F5F7FA" }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar
                    name={player.fullname}
                    dataKey="value"
                    stroke="#39FF88"
                    fill="#00E5FF"
                    fillOpacity={0.35}
                    strokeWidth={2}
                  />
                  <Tooltip />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </NeonCard>

      {/* TreeSHAP Feature Explanations */}
      <HudPanel
        title="Top Contributing Features (CatBoost TreeSHAP)"
        subtitle={`Profile signals driving the ${player.predicted_role} prediction`}
        accent="green"
      >
        <div className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={player.top_features} layout="vertical" margin={{ left: 20, right: 16 }}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.12} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="label" width={135} tick={{ fontSize: 11 }} />
              <ReferenceLine x={0} stroke="#94A3B8" />
              <Tooltip formatter={(v: number) => [v.toFixed(4), "SHAP"]} />
              <Bar dataKey="contribution" radius={[4, 4, 4, 4]}>
                {player.top_features.map((f) => (
                  <Cell key={f.feature} fill={f.contribution >= 0 ? "#39FF88" : "#E10600"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </HudPanel>

      {/* Similar Players */}
      {similar && (
        <section className="space-y-3">
          <div>
            <h2 className="font-display text-lg font-bold">Most Similar Players (Feature Space)</h2>
            <p className="text-xs text-[var(--text-secondary)]">
              KMeans Cluster #{similar.cluster_id}: {similar.cluster_label}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {similar.similar_players.map(({ player: sp, similarity }) => (
              <Link key={sp.id} href={`/players/${sp.id}`} className="block">
                <NeonCard glow="green" className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PlayerAvatar name={sp.fullname} imagePath={sp.image_path} hasPhoto={sp.has_photo} size="md" />
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{sp.fullname}</div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {sp.country_name} • {sp.bowlingstyle || sp.battingstyle || "Profile"}
                      </div>
                      <div className="mt-1">
                        <RoleBadge role={sp.position} />
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-lg font-black scoreboard-num text-neongreen">
                      {(similarity * 100).toFixed(0)}%
                    </div>
                    <div className="text-[10px] font-hud uppercase text-electriccyan">Match</div>
                  </div>
                </NeonCard>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
