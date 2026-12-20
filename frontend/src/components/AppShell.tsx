"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  BarChart3,
  Bot,
  Code2,
  Compass,
  GitCompareArrows,
  Home,
  Languages,
  Menu,
  Moon,
  Search,
  Sparkles,
  Sun,
  Target,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import { StadiumAtmosphere } from "@/components/StadiumAtmosphere";
import { CustomCursor } from "@/components/CustomCursor";
import { PageTransition } from "@/components/PageTransition";
import { CommandPalette } from "@/components/CommandPalette";
import { FloatingAssistantHud } from "@/components/FloatingAssistantHud";
import { AchievementsModal } from "@/components/AchievementsModal";

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresAssistant?: boolean;
}

const ALL_NAV: NavItem[] = [
  { href: "/", labelKey: "navHome", icon: Home },
  { href: "/predict", labelKey: "navPredict", icon: Sparkles },
  { href: "/players", labelKey: "navPlayers", icon: Users },
  { href: "/compare", labelKey: "navCompare", icon: GitCompareArrows },
  { href: "/squad", labelKey: "navSquad", icon: Target },
  { href: "/scout", labelKey: "navScout", icon: Compass },
  { href: "/insights", labelKey: "navInsights", icon: BarChart3 },
  { href: "/assistant", labelKey: "navAssistant", icon: Bot, requiresAssistant: true },
  { href: "/api-docs", labelKey: "navApiDocs", icon: Code2 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { lang, toggleLang, t } = useI18n();
  const { theme, toggleTheme } = useTheme();
  const { soundEnabled, toggleSound, reducedMotion, toggleReducedMotion, playSfx, haptic } = useEffects();
  const { unlocked, totalXp } = useAchievements();

  const [assistantEnabled, setAssistantEnabled] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [wakingServer, setWakingServer] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [badgesOpen, setBadgesOpen] = useState(false);

  // Mobile horizontal swipe between primary tabs
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const slowTimer = setTimeout(() => {
      if (!cancelled) setWakingServer(true);
    }, 2200);

    const checkHealth = () => {
      api
        .health()
        .then((h) => {
          if (cancelled) return;
          clearTimeout(slowTimer);
          setApiOnline(true);
          setWakingServer(false);
          setAssistantEnabled(h.assistant_enabled);
        })
        .catch(() => {
          if (cancelled) return;
          setApiOnline(false);
          setWakingServer(true);
          retryTimer = setTimeout(checkHealth, 4500);
        });
    };

    checkHealth();
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const visibleNav = ALL_NAV.filter((item) => !item.requiresAssistant || assistantEnabled);
  const mobilePrimary = visibleNav.slice(0, 4);
  const mobileMore = visibleNav.slice(4);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || reducedMotion) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 85) return;
    const curIdx = mobilePrimary.findIndex((item) => isActive(item.href));
    if (curIdx === -1) return;
    const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
    if (nextIdx >= 0 && nextIdx < mobilePrimary.length) {
      haptic(8);
      router.push(mobilePrimary[nextIdx].href);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-primary)] text-[var(--text-primary)] relative"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <StadiumAtmosphere />
      <CustomCursor />

      {/* Desktop HUD Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white/95 dark:bg-void/95 backdrop-blur-xl text-pitch-950 dark:text-floodlight border-r border-pitch-800/15 dark:border-neongreen/20 z-30 transition-colors">
        <div className="p-5 border-b border-pitch-800/10 dark:border-white/10 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="h-10 w-10 rounded-xl bg-cricketred flex items-center justify-center shadow-md dark:shadow-neon-red border border-pitch-800/20 dark:border-neongreen/60 group-hover:scale-105 transition">
              <span className="font-display font-black text-white text-sm">PQ</span>
            </div>
            <div>
              <div className="font-display font-extrabold text-lg tracking-wider leading-none text-pitch-950 dark:text-floodlight">
                PITCH<span className="text-emerald-700 dark:text-neongreen">IQ</span>
              </div>
              <div className="text-[10px] font-hud uppercase tracking-widest text-teal-700 dark:text-electriccyan mt-1">
                {t("brandTag")}
              </div>
            </div>
          </Link>
        </div>

        {/* Ctrl+K Search Trigger */}
        <div className="px-3 pt-3">
          <button
            onClick={() => {
              playSfx("tick");
              setCmdOpen(true);
            }}
            className="w-full min-h-[44px] flex items-center justify-between rounded-xl bg-pitch-800/5 dark:bg-white/5 hover:bg-pitch-800/10 dark:hover:bg-neongreen/10 border border-pitch-800/15 dark:border-white/10 hover:border-pitch-800/40 dark:hover:border-neongreen/50 px-3 text-xs text-pitch-900 dark:text-slate-300 transition"
          >
            <span className="inline-flex items-center gap-2">
              <Search className="h-3.5 w-3.5 text-emerald-700 dark:text-neongreen" /> Quick Search...
            </span>
            <kbd className="rounded bg-pitch-800/10 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-hud text-teal-800 dark:text-electriccyan">Ctrl K</kbd>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto hud-scroll px-3 py-2 space-y-0.5" aria-label="Main navigation">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => playSfx("tick")}
                className={`relative min-h-[38px] flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium transition-all ${
                  active
                    ? "bg-pitch-800 text-white dark:bg-pitch-800/70 dark:text-neongreen border border-pitch-800 dark:border-neongreen/50 shadow-sm dark:shadow-neon-green"
                    : "text-pitch-900 dark:text-slate-300 hover:bg-pitch-800/10 dark:hover:bg-white/5 hover:text-pitch-950 dark:hover:text-floodlight"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-neongreen" : "text-teal-700 dark:text-electriccyan/80"
                  }`}
                />
                <span className="font-hud text-sm tracking-wide">{t(item.labelKey)}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom HUD Controls */}
        <div className="p-3.5 border-t border-pitch-800/10 dark:border-white/10 space-y-2.5">
          <button
            onClick={() => {
              playSfx("tick");
              setBadgesOpen(true);
            }}
            className="w-full min-h-[44px] flex items-center justify-between rounded-xl bg-emerald-700/10 dark:bg-neongreen/10 border border-emerald-700/30 dark:border-neongreen/30 hover:border-emerald-700 dark:hover:border-neongreen px-3 text-xs font-hud transition"
          >
            <span className="inline-flex items-center gap-2 text-emerald-800 dark:text-neongreen font-bold">
              <Trophy className="h-4 w-4" /> {unlocked.length}/6 Badges
            </span>
            <span className="scoreboard-num text-teal-800 dark:text-electriccyan">{totalXp} XP</span>
          </button>

          <div className="grid grid-cols-4 gap-1.5">
            <button
              onClick={toggleSound}
              title={soundEnabled ? "Mute SFX" : "Enable Stadium SFX"}
              aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
              className={`min-h-[44px] flex items-center justify-center rounded-xl border transition ${
                soundEnabled
                  ? "bg-emerald-700/15 dark:bg-neongreen/15 border-emerald-700/50 dark:border-neongreen/60 text-emerald-800 dark:text-neongreen"
                  : "bg-pitch-800/5 dark:bg-white/5 border-pitch-800/15 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-pitch-950 dark:hover:text-white"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
            <button
              onClick={toggleReducedMotion}
              title={reducedMotion ? "Effects Reduced (Click to enable full FX)" : "Reduce Motion & FX"}
              aria-label="Toggle reduced visual effects"
              className={`min-h-[44px] flex items-center justify-center rounded-xl border transition ${
                reducedMotion
                  ? "bg-teal-700/15 dark:bg-electriccyan/15 border-teal-700/50 dark:border-electriccyan/60 text-teal-800 dark:text-electriccyan"
                  : "bg-pitch-800/5 dark:bg-white/5 border-pitch-800/15 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:text-pitch-950 dark:hover:text-white"
              }`}
            >
              <Wind className="h-4 w-4" />
            </button>
            <button
              onClick={toggleLang}
              title="Switch language between English and Bangla"
              className="min-h-[44px] flex items-center justify-center rounded-xl bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 hover:border-emerald-700 dark:hover:border-neongreen/50 text-xs font-bold text-emerald-800 dark:text-neongreen"
            >
              <Languages className="h-3.5 w-3.5 mr-0.5" />
              {lang === "en" ? "BN" : "EN"}
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle dark or light theme"
              className="min-h-[44px] flex items-center justify-center rounded-xl bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 hover:border-teal-700 dark:hover:border-electriccyan/50 text-teal-800 dark:text-electriccyan"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2 px-1 text-[11px] font-hud text-slate-600 dark:text-slate-400">
            <span
              className={`h-2 w-2 rounded-full ${
                apiOnline === true
                  ? "bg-emerald-600 dark:bg-neongreen dark:shadow-neon-green"
                  : apiOnline === false
                  ? "bg-cricketred"
                  : "bg-teal-600 dark:bg-electriccyan animate-pulse"
              }`}
            />
            <span>
              {apiOnline === true
                ? "HUD ONLINE • CATBOOST READY"
                : apiOnline === false
                ? "API OFFLINE (PORT 8000)"
                : "CONNECTING HUD..."}
            </span>
          </div>
        </div>
      </aside>

      {/* Mobile Top HUD Bar */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 dark:bg-void/95 backdrop-blur-xl border-b border-pitch-800/15 dark:border-neongreen/20 px-3 py-2 flex items-center justify-between text-pitch-950 dark:text-floodlight transition-colors">
        <Link href="/" className="flex items-center gap-2 min-h-[44px]">
          <div className="h-8 w-8 rounded-lg bg-cricketred flex items-center justify-center border border-pitch-800/20 dark:border-neongreen/60">
            <span className="font-display font-black text-white text-xs">PQ</span>
          </div>
          <span className="font-display font-extrabold text-base tracking-wider text-pitch-950 dark:text-floodlight">
            PITCH<span className="text-emerald-700 dark:text-neongreen">IQ</span>
          </span>
        </Link>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCmdOpen(true)}
            aria-label="Search players and pages"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-pitch-800/10 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 text-emerald-800 dark:text-neongreen"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute sound" : "Enable sound"}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-pitch-800/10 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 ${
              soundEnabled ? "text-emerald-800 dark:text-neongreen" : "text-slate-600 dark:text-slate-400"
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            onClick={() => setBadgesOpen(true)}
            aria-label="Open badges"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-pitch-800/10 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 text-teal-800 dark:text-electriccyan"
          >
            <Trophy className="h-4 w-4" />
          </button>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-pitch-800/10 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 text-emerald-800 dark:text-neongreen"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-24 lg:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {wakingServer && apiOnline !== true && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 rounded-2xl border border-electriccyan/50 bg-void/90 px-4 py-3 text-xs text-floodlight flex items-center gap-3 shadow-neon-cyan"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-electriccyan animate-ping shrink-0" />
              <span>
                <strong className="text-electriccyan font-display">Waking up the server…</strong> Free-tier
                instances sleep when idle and take ~20–40 seconds to boot. Retrying automatically.
              </span>
            </div>
          )}
          <PageTransition>{children}</PageTransition>
        </div>
      </main>

      {/* Mobile Bottom Tab Bar with Animated Neon Indicator */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-void/95 backdrop-blur-xl border-t border-pitch-800/15 dark:border-neongreen/25 grid grid-cols-5 text-pitch-950 dark:text-floodlight transition-colors"
        aria-label="Mobile navigation"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => {
                haptic(8);
                playSfx("tick");
                setMoreOpen(false);
              }}
              className={`relative min-h-[56px] flex flex-col items-center justify-center py-2 text-[11px] font-hud font-semibold ${
                active ? "text-emerald-700 dark:text-neongreen" : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="mobile-neon-tab"
                  className="absolute top-0 inset-x-3 h-[3px] rounded-full bg-emerald-700 dark:bg-neongreen dark:shadow-neon-green"
                  transition={{ type: "spring", stiffness: 380, damping: 30 }}
                />
              )}
              <Icon className="h-5 w-5 mb-0.5" />
              <span className="truncate max-w-[66px]">{t(item.labelKey)}</span>
            </Link>
          );
        })}
        <button
          onClick={() => {
            haptic(8);
            setMoreOpen((o) => !o);
          }}
          className={`min-h-[56px] flex flex-col items-center justify-center py-2 text-[11px] font-hud font-semibold ${
            moreOpen ? "text-teal-700 dark:text-electriccyan" : "text-slate-600 dark:text-slate-400"
          }`}
          aria-expanded={moreOpen}
          aria-label="More pages and settings"
        >
          {moreOpen ? <X className="h-5 w-5 mb-0.5" /> : <Menu className="h-5 w-5 mb-0.5" />}
          <span>{t("navMore")}</span>
        </button>
      </nav>

      {/* Mobile More Drawer */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/60 backdrop-blur-sm flex items-end pb-16"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full bg-white dark:bg-void/95 text-pitch-950 dark:text-floodlight rounded-t-2xl border-t border-pitch-800/20 dark:border-neongreen/40 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-2 gap-2.5">
              {mobileMore.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className="min-h-[48px] flex items-center gap-2.5 rounded-xl bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 p-3 text-sm font-hud font-semibold hover:border-emerald-700 dark:hover:border-neongreen/60"
                  >
                    <Icon className="h-4 w-4 text-teal-700 dark:text-electriccyan" />
                    <span>{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </div>
            <div className="flex gap-2 pt-1 border-t border-pitch-800/10 dark:border-white/10">
              <button
                onClick={toggleReducedMotion}
                className="flex-1 min-h-[44px] rounded-xl bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 text-xs font-hud font-bold flex items-center justify-center gap-1.5 text-teal-800 dark:text-electriccyan"
              >
                <Wind className="h-4 w-4" />
                {reducedMotion ? "Full FX: OFF" : "Reduce Effects"}
              </button>
              <button
                onClick={toggleLang}
                className="flex-1 min-h-[44px] rounded-xl bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 text-xs font-hud font-bold flex items-center justify-center gap-1.5 text-emerald-800 dark:text-neongreen"
              >
                <Languages className="h-4 w-4" />
                {lang === "en" ? "বাংলা" : "English"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Global Overlays */}
      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <AchievementsModal open={badgesOpen} onClose={() => setBadgesOpen(false)} />
      <FloatingAssistantHud enabled={assistantEnabled} />
    </div>
  );
}
