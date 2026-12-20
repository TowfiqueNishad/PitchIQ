"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bot, Send, Sparkles, Wrench } from "lucide-react";
import { api } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { RoleBadge } from "@/components/RoleBadge";
import type { AssistantStatusResponse, AssistantToolTrace, PlayerSummary } from "@/types/pitchiq";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  tools_used?: AssistantToolTrace[];
  cited_players?: PlayerSummary[];
}

function renderFormattedText(text: string) {
  return text.split("\n").map((line, li) => {
    const cleanLine = line.replace(/^#{1,3}\s+/, "");
    const isHeading = /^#{1,3}\s+/.test(line);
    const tokens = cleanLine.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
    const rendered = tokens.map((tok, ti) => {
      if (tok.startsWith("**") && tok.endsWith("**")) {
        return <strong key={ti} className="font-bold">{tok.slice(2, -2)}</strong>;
      }
      if (tok.startsWith("`") && tok.endsWith("`")) {
        return (
          <code key={ti} className="rounded bg-black/10 dark:bg-white/10 px-1 py-0.5 font-mono text-xs">
            {tok.slice(1, -1)}
          </code>
        );
      }
      if (tok.startsWith("*") && tok.endsWith("*") && tok.length > 2) {
        return <em key={ti} className="opacity-80">{tok.slice(1, -1)}</em>;
      }
      return <React.Fragment key={ti}>{tok}</React.Fragment>;
    });
    return (
      <div key={li} className={isHeading ? "font-display font-bold text-base mb-1" : li > 0 ? "mt-1" : ""}>
        {rendered}
      </div>
    );
  });
}

const STARTER_PROMPTS = [
  "Who could replace an injured left-arm spinner from Bangladesh?",
  "Find young right-arm fast bowlers from Pakistan under age 25.",
  "Predict the role for a 22-year-old left-hand batter who bowls legbreak from India.",
  "Who are the top wicketkeeper options from Australia in the database?",
];

export default function AssistantPage() {
  const { t } = useI18n();
  const [status, setStatus] = useState<AssistantStatusResponse | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAssistantStatus()
      .then(setStatus)
      .catch(() => setStatus({ enabled: false }));
  }, []);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const history = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await api.chatAssistant(trimmed, history);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply,
          tools_used: res.tools_used,
          cited_players: res.cited_players,
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant request failed.");
    } finally {
      setLoading(false);
    }
  };

  if (status && !status.enabled) {
    return (
      <div className="max-w-2xl mx-auto stadium-card p-8 text-center space-y-4">
        <Bot className="h-12 w-12 mx-auto text-amberboard" />
        <h1 className="text-2xl font-extrabold">Cricket Assistant Not Configured</h1>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
          No LLM API key is currently set, so the AI Cricket Assistant is gracefully hidden from navigation.
          To enable it, add <code>LLM_PROVIDER</code> (<code>gemini</code>, <code>anthropic</code>, or{" "}
          <code>openai</code>) and <code>LLM_API_KEY</code> to <code>backend/.env</code> and restart FastAPI.
        </p>
        <Link
          href="/players"
          className="inline-flex items-center gap-2 rounded-xl bg-amberboard text-pitch-950 font-bold text-sm px-5 py-2.5"
        >
          Explore 19,109 Players Instead
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{t("assistantTitle")}</h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t("assistantSubtitle")}</p>
      </div>

      {/* Chat Container */}
      <div className="stadium-card p-4 sm:p-6 flex flex-col h-[calc(100vh-12rem)] min-h-[420px] max-h-[680px]">
        <div className="flex-1 space-y-4 overflow-y-auto hud-scroll mb-4 pr-1">
          {messages.length === 0 && (
            <div className="py-8 text-center space-y-4">
              <Sparkles className="h-10 w-10 mx-auto text-amberboard" />
              <p className="text-sm text-[var(--text-secondary)]">
                Ask any scouting, role-prediction, or squad question. Every answer is grounded strictly in PitchIQ tool calls.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className="rounded-xl border border-[var(--border-subtle)] hover:border-amberboard/60 p-3 text-xs font-medium transition"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, idx) => (
            <div key={idx} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm space-y-3 ${
                  m.role === "user"
                    ? "bg-pitch-800 text-white"
                    : "bg-[var(--bg-primary)] border border-[var(--border-subtle)]"
                }`}
              >
                <div className="leading-relaxed">{renderFormattedText(m.content)}</div>

                {m.tools_used && m.tools_used.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1 border-t border-[var(--border-subtle)]">
                    {m.tools_used.map((tool, ti) => (
                      <span
                        key={ti}
                        className="inline-flex items-center gap-1 rounded-md bg-amberboard/15 text-amber-700 dark:text-amberboard px-2 py-0.5 text-[10px] font-mono"
                      >
                        <Wrench className="h-3 w-3" /> {tool.tool}: {tool.summary}
                      </span>
                    ))}
                  </div>
                )}

                {m.cited_players && m.cited_players.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {m.cited_players.slice(0, 4).map((p) => (
                      <Link
                        key={p.id}
                        href={`/players/${p.id}`}
                        className="rounded-xl border border-[var(--border-subtle)] hover:border-amberboard p-2 flex items-center gap-2 bg-[var(--bg-surface)]"
                      >
                        <PlayerAvatar name={p.fullname} imagePath={p.image_path} hasPhoto={p.has_photo} size="sm" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{p.fullname}</div>
                          <div className="text-[10px] text-[var(--text-secondary)] truncate">
                            {p.country_name} • <RoleBadge role={p.position} subtle />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs text-amberboard font-mono animate-pulse">
              Calling PitchIQ tools &amp; drafting grounded response...
            </div>
          )}
          {error && <div className="text-xs text-cricketred">{error}</div>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex items-center gap-2 border-t border-[var(--border-subtle)] pt-3"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about players, replacements, role predictions, or XI balance..."
            className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-4 py-2.5 text-sm focus:outline-none focus:border-amberboard"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-xl bg-amberboard hover:bg-amber-400 text-pitch-950 font-bold px-4 py-2.5 text-sm inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
