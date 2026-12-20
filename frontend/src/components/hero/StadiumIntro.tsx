"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useEffects } from "@/lib/effects";

const SESSION_KEY = "pitchiq-intro-played";

export function StadiumIntro() {
  const { reducedMotion, isLowEnd, playSfx } = useEffects();
  const [visible, setVisible] = useState(false);
  const [litBanks, setLitBanks] = useState(0);

  useEffect(() => {
    if (reducedMotion || isLowEnd) return;
    if (typeof window === "undefined") return;
    if (window.innerWidth < 768) return;
    if (sessionStorage.getItem(SESSION_KEY)) return;

    setVisible(true);
    sessionStorage.setItem(SESSION_KEY, "1");

    const timers: ReturnType<typeof setTimeout>[] = [];
    [1, 2, 3, 4].forEach((bank, idx) => {
      timers.push(
        setTimeout(() => {
          setLitBanks(bank);
          playSfx("clunk");
        }, 260 + idx * 340)
      );
    });
    timers.push(setTimeout(() => setVisible(false), 2650));

    return () => timers.forEach(clearTimeout);
  }, [reducedMotion, isLowEnd, playSfx]);

  const skip = () => setVisible(false);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          className="fixed inset-0 z-[100] bg-void flex flex-col items-center justify-center overflow-hidden px-6"
          role="dialog"
          aria-label="PitchIQ Stadium Intro"
        >
          {/* 4 Stadium Floodlight Banks */}
          <div className="absolute top-8 inset-x-8 flex justify-between max-w-4xl mx-auto">
            {[1, 2, 3, 4].map((bank) => {
              const on = litBanks >= bank;
              return (
                <div key={bank} className="flex flex-col items-center gap-2">
                  <div
                    className={`grid grid-cols-3 gap-1 p-2 rounded-lg border transition-all duration-200 ${
                      on
                        ? "border-neongreen bg-floodlight/90 shadow-[0_0_40px_rgba(57,255,136,0.9)]"
                        : "border-white/10 bg-white/5 opacity-25"
                    }`}
                  >
                    {Array.from({ length: 6 }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-2 w-2 rounded-full ${on ? "bg-white" : "bg-slate-700"}`}
                      />
                    ))}
                  </div>
                  {on && (
                    <motion.div
                      initial={{ opacity: 0, scaleY: 0.3 }}
                      animate={{ opacity: 0.35, scaleY: 1 }}
                      className="w-16 h-48 bg-gradient-to-b from-neongreen/60 via-electriccyan/20 to-transparent blur-xl origin-top"
                    />
                  )}
                </div>
              );
            })}
          </div>

          {/* Rolling Neon Haze */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: litBanks >= 2 ? 0.55 : 0 }}
            className="pointer-events-none absolute inset-0 bg-stadium-glow"
          />

          {/* Neon Logo Line Assembly */}
          <div className="relative z-10 text-center">
            <svg viewBox="0 0 360 90" className="w-72 sm:w-96 h-24 mx-auto">
              <motion.path
                d="M 20 10 H 340 A 14 14 0 0 1 354 24 V 66 A 14 14 0 0 1 340 80 H 20 A 14 14 0 0 1 6 66 V 24 A 14 14 0 0 1 20 10 Z"
                fill="none"
                stroke="#39FF88"
                strokeWidth="2"
                strokeDasharray="900"
                initial={{ strokeDashoffset: 900, opacity: 0 }}
                animate={{ strokeDashoffset: litBanks >= 2 ? 0 : 900, opacity: litBanks >= 2 ? 1 : 0 }}
                transition={{ duration: 0.9, ease: "easeInOut" }}
              />
              <motion.text
                x="180"
                y="56"
                textAnchor="middle"
                className="font-display font-extrabold"
                fontSize="38"
                letterSpacing="8"
                fill="#F5F7FA"
                initial={{ opacity: 0, letterSpacing: "18px" }}
                animate={{ opacity: litBanks >= 3 ? 1 : 0, letterSpacing: "8px" }}
                transition={{ duration: 0.55 }}
              >
                PITCHIQ
              </motion.text>
            </svg>
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: litBanks >= 4 ? 1 : 0, y: litBanks >= 4 ? 0 : 8 }}
              className="font-hud uppercase tracking-[0.3em] text-xs text-electriccyan mt-2"
            >
              FLOODLIT NEON • CRICKET ROLE HUD
            </motion.p>
          </div>

          <button
            onClick={skip}
            className="absolute top-6 right-6 min-h-[44px] rounded-xl border border-white/20 bg-white/5 hover:border-neongreen px-4 py-2 text-xs font-hud uppercase tracking-widest text-floodlight transition"
          >
            Skip Intro
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
