"use client";

import React, { useEffect, useMemo, useState } from "react";
import Particles, { initParticlesEngine } from "@tsparticles/react";
import { loadSlim } from "@tsparticles/slim";
import { useEffects } from "@/lib/effects";

export function StadiumAtmosphere() {
  const { reducedMotion, isLowEnd } = useEffects();
  const [particlesReady, setParticlesReady] = useState(false);

  useEffect(() => {
    if (reducedMotion || isLowEnd) return;
    if (typeof window !== "undefined" && window.innerWidth < 768) return;
    const timer = setTimeout(() => {
      initParticlesEngine(async (engine) => {
        await loadSlim(engine);
      })
        .then(() => setParticlesReady(true))
        .catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [reducedMotion, isLowEnd]);

  const particleOptions = useMemo(
    () => ({
      fpsLimit: isLowEnd ? 30 : 60,
      particles: {
        number: { value: isLowEnd ? 14 : 38, density: { enable: true } },
        color: { value: ["#39FF88", "#00E5FF", "#F5F7FA"] },
        opacity: { value: { min: 0.08, max: 0.35 } },
        size: { value: { min: 1, max: 2.6 } },
        move: {
          enable: true,
          speed: isLowEnd ? 0.3 : 0.6,
          direction: "top-right" as const,
          outModes: { default: "out" as const },
        },
      },
      detectRetina: false,
    }),
    [isLowEnd]
  );

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden hidden dark:block"
      aria-hidden="true"
    >
      {/* Volumetric floodlight beams from top corners */}
      <div
        className={`absolute -top-24 -left-24 h-[520px] w-[420px] blur-3xl ${
          reducedMotion ? "opacity-20" : "floodlight-beam-left"
        }`}
        style={{
          background:
            "conic-gradient(from 125deg at 0% 0%, rgba(57,255,136,0.28), rgba(0,229,255,0.12) 28%, transparent 55%)",
        }}
      />
      <div
        className={`absolute -top-24 -right-24 h-[520px] w-[420px] blur-3xl ${
          reducedMotion ? "opacity-15" : "floodlight-beam-right"
        }`}
        style={{
          background:
            "conic-gradient(from 200deg at 100% 0%, transparent 45%, rgba(0,229,255,0.22) 72%, rgba(57,255,136,0.24))",
        }}
      />

      {/* Perspective glowing pitch-grid floor */}
      <div className="absolute inset-x-0 bottom-0 h-56 pitch-grid-floor opacity-35" />

      {/* Drifting stadium haze/dust particles */}
      {!reducedMotion && particlesReady && (
        <Particles id="pitchiq-haze-particles" options={particleOptions} className="absolute inset-0" />
      )}
    </div>
  );
}
