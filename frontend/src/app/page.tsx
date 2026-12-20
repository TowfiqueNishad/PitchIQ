"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Code2,
  Compass,
  GitCompareArrows,
  Info,
  Search,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { StadiumIntro } from "@/components/hero/StadiumIntro";
import { ScrollPitchStory } from "@/components/hero/ScrollPitchStory";
import { SpinRandomPlayer } from "@/components/SpinRandomPlayer";
import { LazyOnVisible } from "@/components/LazyOnVisible";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { NeonCard } from "@/components/ui/NeonCard";
import { ScoreNumber } from "@/components/ui/ScoreNumber";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { HealthResponse, PlayerSummary } from "@/types/pitchiq";

const CricketBall3D = dynamic(
  () => import("@/components/hero/CricketBall3D").then((m) => m.CricketBall3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full flex items-center justify-center">
        <div
          className="h-40 w-40 rounded-full border-2 border-neongreen/40"
          style={{
            background: "radial-gradient(circle at 32% 30%, #FF3B30, #C8102E 52%, #5C0505 100%)",
          }}
        />
      </div>
    ),
  }
);
const GlobalCricketGlobe = dynamic(
  () => import("@/components/GlobalCricketGlobe").then((m) => m.GlobalCricketGlobe),
  { ssr: false }
);

export default function HomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PlayerSummary[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [ballSpinning, setBallSpinning] = useState(false);

  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api
        .getPlayers({ q: trimmed, page_size: 5 })
        .then((res) => setSuggestions(res.items))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => clearTimeout(timer);
  }, [query]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    router.push(query.trim() ? `/players?q=${encodeURIComponent(query.trim())}` : "/players");
  };

  const features = [
    {
      href: "/predict",
      icon: Sparkles,
      title: t("navPredict"),
      desc: "Third-Umpire Role Reveal with DECISION PENDING scan, confetti burst, CatBoost probabilities, TreeSHAP bars & CSV batch scoring.",
      glow: "green" as const,
      accent: "text-neongreen",
    },
    {
      href: "/players",
      icon: Users,
      title: t("navPlayers"),
      desc: "Filter 19,109 Sportmonks & ESPNcricinfo players, inspect rotating 3D Hologram Player Cards, and export PNG cards.",
      glow: "cyan" as const,
      accent: "text-electriccyan",
    },
    {
      href: "/compare",
      icon: GitCompareArrows,
      title: "Face-Off Compare",
      desc: "Fight-intro VS lightning flash with head-to-head stat battles, glowing row winners, and overlaid neon radar charts.",
      glow: "red" as const,
      accent: "text-cricketred",
    },
    {
      href: "/squad",
      icon: Target,
      title: t("navSquad"),
      desc: "Top-down 2.5D cricket ground: drag players onto field positions with snap animation and live power-gauge balance meter.",
      glow: "green" as const,
      accent: "text-neongreen",
    },
    {
      href: "/scout",
      icon: Compass,
      title: "Talent Scout Quiz",
      desc: "Swipeable step-by-step animated questionnaire revealing your best-fit role and top 3 pro lookalikes.",
      glow: "cyan" as const,
      accent: "text-electriccyan",
    },
    {
      href: "/insights",
      icon: BarChart3,
      title: t("navInsights"),
      desc: "Interactive Recharts dashboards, all 12 CSE422 notebook classifiers, ROC AUC benchmarks, and figure lightbox.",
      glow: "green" as const,
      accent: "text-neongreen",
    },
    ...(health?.assistant_enabled
      ? [
          {
            href: "/assistant",
            icon: Bot,
            title: t("navAssistant"),
            desc: "Ask natural-language scouting & squad questions backed strictly by PitchIQ tool calling.",
            glow: "cyan" as const,
            accent: "text-electriccyan",
          },
        ]
      : []),
    {
      href: "/api-docs",
      icon: Code2,
      title: t("navApiDocs"),
      desc: "Versioned /api/v1 REST endpoints, curl snippets, rate limiting, and interactive Swagger UI.",
      glow: "cyan" as const,
      accent: "text-electriccyan",
    },
  ];

  return (
    <div className="space-y-8">
      <StadiumIntro />

      {/* Floodlit Neon Hero + Interactive 3D Cricket Ball */}
      <section className="relative overflow-hidden rounded-3xl hud-surface hud-scanlines hud-brackets bg-void/90 text-floodlight border-neongreen/35 p-6 sm:p-10 shadow-2xl">
        <div className="pointer-events-none absolute inset-0 bg-stadium-glow" />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-neongreen/10 border border-neongreen/40 px-3.5 py-1 text-xs font-hud uppercase tracking-widest text-neongreen">
              <span className="h-2 w-2 rounded-full bg-neongreen animate-pulse" />
              FLOODLIT NEON HUD • CATBOOST DEPTH-6 + SMOTE
            </div>
            <h1 className="text-3xl sm:text-5xl font-display font-extrabold tracking-tight leading-tight">
              {t("heroTitle")}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {t("heroSubtitle")}
            </p>

            {/* Hero Live Search */}
            <form onSubmit={handleSearch} className="pt-2 relative max-w-2xl">
              <div className="flex items-center rounded-2xl bg-void/90 border border-neongreen/35 focus-within:border-neongreen focus-within:shadow-neon-green p-1.5 transition">
                <Search className="h-5 w-5 text-neongreen ml-3 shrink-0" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label="Search cricketers"
                  className="w-full min-h-[44px] bg-transparent px-3 text-sm text-floodlight placeholder:text-slate-400 focus:outline-none"
                />
                <MagneticButton type="submit" variant="primary" size="md">
                  {t("searchAction")}
                </MagneticButton>
              </div>

              {suggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 rounded-2xl bg-void/95 border border-neongreen/50 shadow-2xl overflow-hidden z-30 backdrop-blur-xl">
                  {suggestions.map((p) => (
                    <Link
                      key={p.id}
                      href={`/players/${p.id}`}
                      className="min-h-[48px] flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-neongreen/10 transition border-b border-white/5 last:border-none"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="sm" />
                        <div className="truncate">
                          <div className="text-sm font-semibold text-white truncate">{p.fullname}</div>
                          <div className="text-xs text-slate-400 truncate">
                            {p.country_name} {p.bowlingstyle ? `• ${p.bowlingstyle}` : ""}
                          </div>
                        </div>
                      </div>
                      <RoleBadge role={p.position} />
                    </Link>
                  ))}
                </div>
              )}
            </form>
          </div>

          {/* 3D Interactive Cricket Ball */}
          <div className="lg:col-span-5 h-64 sm:h-72 relative flex items-center justify-center">
            <CricketBall3D spinBoost={ballSpinning} />
            <div className="pointer-events-none absolute bottom-1 text-[10px] font-hud uppercase tracking-widest text-electriccyan/80">
              Move cursor or tilt device • 3D Leather Seam
            </div>
          </div>
        </div>
      </section>

      {/* Scoreboard Count-Up Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Quick metrics">
        <NeonCard glow="green" className="p-5">
          <div className="text-xs font-hud uppercase tracking-widest text-[var(--text-secondary)]">
            {t("statPlayers")}
          </div>
          <div className="mt-2 text-2xl sm:text-4xl font-black text-pitch-800 dark:text-neongreen">
            <ScoreNumber value={health?.players_count || 19109} />
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">Sportmonks + Cricinfo</div>
        </NeonCard>

        <NeonCard glow="cyan" className="p-5">
          <div className="text-xs font-hud uppercase tracking-widest text-[var(--text-secondary)]">
            {t("statCountries")}
          </div>
          <div className="mt-2 text-2xl sm:text-4xl font-black text-pitch-800 dark:text-electriccyan">
            <ScoreNumber value={104} />
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">Global Cricket Pool</div>
        </NeonCard>

        <NeonCard glow="green" className="p-5">
          <div className="text-xs font-hud uppercase tracking-widest text-[var(--text-secondary)]">
            {t("statAccuracy")}
          </div>
          <div className="mt-2 text-2xl sm:text-4xl font-black text-pitch-800 dark:text-neongreen">
            <ScoreNumber value={39.2} decimals={1} suffix="%" />
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">Baseline 32.9% (4 roles)</div>
        </NeonCard>

        <NeonCard glow="cyan" className="p-5">
          <div className="text-xs font-hud uppercase tracking-widest text-[var(--text-secondary)]">
            {t("statRocAuc")}
          </div>
          <div className="mt-2 text-2xl sm:text-4xl font-black text-pitch-800 dark:text-electriccyan">
            <ScoreNumber value={0.661} decimals={3} formatLocale={false} />
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">0.760 Wicketkeeper AUC</div>
        </NeonCard>
      </section>

      {/* GSAP ScrollTrigger Bowled-Stumps Story */}
      <ScrollPitchStory />

      {/* Spin the Ball Random Player Discovery */}
      <SpinRandomPlayer onSpinStateChange={setBallSpinning} />

      {/* Honest Model Transparency Banner */}
      <div className="hud-surface p-4 border-l-4 border-l-electriccyan flex items-start gap-3">
        <Info className="h-5 w-5 text-electriccyan shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          {t("honestModelNotice")}
        </p>
      </div>

      {/* 3D Tilt Neon Feature Cards */}
      <section>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <Link key={f.href} href={f.href} className="block h-full">
                <NeonCard glow={f.glow} className="p-5 h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <div className="h-11 w-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                        <Icon className={`h-5 w-5 ${f.accent}`} />
                      </div>
                      <ArrowRight className="h-4 w-4 text-[var(--text-secondary)]" />
                    </div>
                    <h2 className="mt-4 text-base font-display font-bold">{f.title}</h2>
                    <p className="mt-1.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                      {f.desc}
                    </p>
                  </div>
                </NeonCard>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3D Global Cricket Map */}
      <LazyOnVisible>
        <GlobalCricketGlobe />
      </LazyOnVisible>
    </div>
  );
}
