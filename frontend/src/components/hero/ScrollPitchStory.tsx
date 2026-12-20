"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useEffects } from "@/lib/effects";

gsap.registerPlugin(ScrollTrigger);

export function ScrollPitchStory() {
  const { reducedMotion } = useEffects();
  const sectionRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const bailLeftRef = useRef<SVGRectElement>(null);
  const bailRightRef = useRef<SVGRectElement>(null);
  const stumpMidRef = useRef<SVGRectElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          start: "top 75%",
          end: "bottom 30%",
          scrub: 0.9,
        },
      });

      // Ball bowls down the neon pitch toward the stumps
      tl.fromTo(
        ballRef.current,
        { x: "-38vw", y: 26, scale: 0.65, rotate: 0 },
        { x: "18vw", y: 0, scale: 1.12, rotate: 720, ease: "power2.in", duration: 1 }
      )
        // Impact flash + bails fly off!
        .to(flashRef.current, { opacity: 1, scale: 1.6, duration: 0.12 }, "-=0.06")
        .to(flashRef.current, { opacity: 0, scale: 2.3, duration: 0.25 })
        .to(
          bailLeftRef.current,
          { x: -38, y: -48, rotation: -125, opacity: 0.85, duration: 0.45, ease: "power2.out" },
          "-=0.28"
        )
        .to(
          bailRightRef.current,
          { x: 44, y: -56, rotation: 140, opacity: 0.85, duration: 0.45, ease: "power2.out" },
          "-=0.45"
        )
        .to(stumpMidRef.current, { rotation: 18, transformOrigin: "bottom center", duration: 0.35 }, "-=0.42")
        .fromTo(
          captionRef.current,
          { opacity: 0.25, y: 14 },
          { opacity: 1, y: 0, duration: 0.4 },
          "-=0.3"
        );
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden rounded-3xl hud-surface hud-brackets bg-void/85 border-neongreen/30 p-6 sm:p-10 min-h-[280px] flex flex-col justify-between"
      aria-label="Scroll storytelling cricket delivery animation"
    >
      {/* Parallax stadium stands & floodlight towers silhouette */}
      <svg
        viewBox="0 0 900 180"
        className="pointer-events-none absolute inset-x-0 top-0 w-full h-40 opacity-20"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          d="M0 150 Q 220 75 450 95 T 900 140 L 900 180 L 0 180 Z"
          fill="#0B3D2E"
        />
        <rect x="70" y="18" width="6" height="120" fill="#39FF88" />
        <rect x="52" y="10" width="42" height="14" rx="3" fill="#F5F7FA" />
        <rect x="820" y="18" width="6" height="120" fill="#00E5FF" />
        <rect x="802" y="10" width="42" height="14" rx="3" fill="#F5F7FA" />
      </svg>

      <div className="relative z-10 flex items-center justify-between">
        <span className="text-[11px] font-display uppercase tracking-[0.25em] text-electriccyan">
          SCROLL DELIVERY TELEMETRY
        </span>
        <span className="text-[11px] font-hud text-neongreen">142.8 KM/H • NEON TRACKER</span>
      </div>

      {/* Glowing Pitch Track + Animated Ball + Stumps */}
      <div className="relative my-6 h-28 flex items-center justify-center">
        {/* Neon pitch line */}
        <div className="absolute inset-x-6 bottom-5 h-[2px] bg-gradient-to-r from-neongreen/20 via-neongreen to-electriccyan shadow-neon-green" />

        {/* Bowled Cricket Ball */}
        <div
          ref={ballRef}
          className="relative z-20 h-11 w-11 rounded-full bg-cricketred border-2 border-floodlight shadow-neon-red flex items-center justify-center"
        >
          <span className="block w-full h-[2px] bg-floodlight/90 rotate-45" />
        </div>

        {/* Impact shockwave */}
        <div
          ref={flashRef}
          className="pointer-events-none absolute right-[16%] sm:right-[22%] h-16 w-16 rounded-full bg-neongreen/50 blur-xl opacity-0"
        />

        {/* Illuminated Stumps & Flying Bails */}
        <svg
          viewBox="0 0 90 110"
          className="absolute right-[10%] sm:right-[18%] bottom-4 h-24 w-20 overflow-visible"
          aria-hidden="true"
        >
          {/* 3 glowing LED stumps */}
          <rect x="20" y="26" width="8" height="78" rx="3" fill="#F5F7FA" stroke="#39FF88" strokeWidth="1.5" />
          <rect
            ref={stumpMidRef}
            x="40"
            y="26"
            width="8"
            height="78"
            rx="3"
            fill="#F5F7FA"
            stroke="#00E5FF"
            strokeWidth="1.5"
          />
          <rect x="60" y="26" width="8" height="78" rx="3" fill="#F5F7FA" stroke="#39FF88" strokeWidth="1.5" />
          {/* 2 LED bails */}
          <rect ref={bailLeftRef} x="19" y="19" width="23" height="6" rx="2" fill="#E10600" />
          <rect ref={bailRightRef} x="46" y="19" width="23" height="6" rx="2" fill="#E10600" />
        </svg>
      </div>

      <div ref={captionRef} className="relative z-10 text-center sm:text-left flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="font-display text-sm sm:text-base font-bold text-floodlight">
          CLEAN BOWLED — <span className="text-neongreen">UNCOVER EVERY PLAYER&apos;S ROLE DNA</span>
        </p>
        <p className="text-xs text-slate-400">
          CatBoost + TreeSHAP • 19,109 Players • 104 Nations
        </p>
      </div>
    </section>
  );
}
