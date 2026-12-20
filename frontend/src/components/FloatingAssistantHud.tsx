"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Send, Sparkles, X } from "lucide-react";
import { api } from "@/lib/api";
import { useEffects } from "@/lib/effects";
import type { PlayerSummary } from "@/types/pitchiq";

interface Msg {
  role: "user" | "assistant";
  content: string;
  cited?: PlayerSummary[];
}

export function FloatingAssistantHud({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();
  const { playSfx, haptic, reducedMotion } = useEffects();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  // Hide the floating drawer when already on the full-screen /assistant page
  if (!enabled || pathname === "/assistant") return null;

  const toggle = () => {
    haptic(10);
    playSfx("tick");
    setOpen((o) => !o);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || loading) return;
    setInput("");
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: q }]);
    setLoading(true);
    try {
      const res = await api.chatAssistant(q, history);
      playSfx("batCrack");
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.reply, cited: res.cited_players },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: err instanceof Error ? err.message : "Assistant unavailable. Please try again.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Floating Glowing AI Orb */}
      <motion.button
        onClick={toggle}
        whileHover={reducedMotion ? undefined : { scale: 1.08 }}
        whileTap={reducedMotion ? undefined : { scale: 0.94 }}
        aria-label="Toggle PitchIQ AI HUD Assistant"
        className="fixed bottom-20 lg:bottom-6 right-5 z-50 h-14 w-14 rounded-full bg-void border-2 border-electriccyan shadow-neon-cyan flex items-center justify-center text-electriccyan"
      >
        {!reducedMotion && (
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full border border-neongreen/60 animate-ping opacity-40"
          />
        )}
        {open ? <X className="h-6 w-6 relative z-10" /> : <Bot className="h-6 w-6 relative z-10" />}
      </motion.button>

      {/* HUD Assistant Panel — explicit fixed positioning (not overridden by hud-surface) */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.95 }}
            style={{
              position: "fixed",
              height: "min(440px, calc(100dvh - 11.5rem))",
            }}
            className="inset-x-3 sm:inset-x-auto sm:right-6 bottom-36 lg:bottom-24 z-[60] sm:w-[380px] rounded-2xl backdrop-blur-xl bg-white/95 dark:bg-void/95 text-pitch-950 dark:text-floodlight border border-pitch-800/25 dark:border-electriccyan/50 shadow-2xl dark:shadow-neon-cyan flex flex-col overflow-hidden"
            role="dialog"
            aria-label="Live AI HUD Assistant"
          >
            <div className="px-4 py-3 border-b border-pitch-800/15 dark:border-white/10 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-teal-700 dark:text-electriccyan" />
                <span className="font-display text-xs font-bold tracking-wider uppercase text-teal-800 dark:text-electriccyan">
                  PITCHIQ AI HUD
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/assistant"
                  onClick={() => setOpen(false)}
                  className="text-[11px] font-hud font-bold text-emerald-700 dark:text-neongreen hover:underline"
                >
                  Full Screen
                </Link>
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close AI HUD"
                  className="text-slate-600 dark:text-slate-400 hover:text-pitch-950 dark:hover:text-white p-1"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto hud-scroll p-3.5 space-y-3 text-xs">
              {messages.length === 0 && (
                <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                  Ask me anything grounded in PitchIQ&apos;s 19,109-player database — e.g.{" "}
                  <span className="text-emerald-700 dark:text-neongreen font-semibold">
                    &ldquo;Left-arm spinners from Bangladesh?&rdquo;
                  </span>
                </p>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[85%] rounded-xl px-3 py-2 whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-pitch-800 text-white border border-emerald-700/40 dark:border-neongreen/40"
                        : "bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/15 dark:border-white/10 text-pitch-950 dark:text-slate-100"
                    }`}
                  >
                    {m.content.replace(/\*\*/g, "")}
                    {m.cited && m.cited.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {m.cited.slice(0, 3).map((p) => (
                          <Link
                            key={p.id}
                            href={`/players/${p.id}`}
                            onClick={() => setOpen(false)}
                            className="rounded-md bg-teal-700/15 dark:bg-electriccyan/15 border border-teal-700/40 dark:border-electriccyan/40 px-2 py-0.5 text-[10px] font-semibold text-teal-800 dark:text-electriccyan hover:opacity-80"
                          >
                            {p.fullname}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {/* Typing Waveform Animation */}
              {loading && (
                <div className="flex items-center gap-1.5 px-2 py-1 text-teal-700 dark:text-electriccyan" aria-label="AI thinking">
                  {[0, 1, 2, 3, 4].map((bar) => (
                    <motion.span
                      key={bar}
                      animate={{ height: ["6px", "18px", "6px"] }}
                      transition={{ duration: 0.7, repeat: Infinity, delay: bar * 0.12 }}
                      className="w-1 rounded-full bg-teal-700 dark:bg-electriccyan inline-block"
                    />
                  ))}
                  <span className="ml-1.5 font-hud text-[11px] uppercase tracking-wider">Querying HUD...</span>
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form onSubmit={handleSend} className="p-2.5 border-t border-pitch-800/15 dark:border-white/10 flex gap-2 shrink-0">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Cricket AI..."
                className="flex-1 min-h-[42px] rounded-xl bg-pitch-800/5 dark:bg-white/5 border border-pitch-800/20 dark:border-white/15 px-3 text-xs text-pitch-950 dark:text-white focus:outline-none focus:border-emerald-700 dark:focus:border-electriccyan"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send message"
                className="min-h-[42px] min-w-[42px] rounded-xl bg-emerald-700 dark:bg-neongreen text-white dark:text-void flex items-center justify-center font-bold disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
