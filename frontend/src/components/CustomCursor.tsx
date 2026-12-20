"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEffects } from "@/lib/effects";

export function CustomCursor() {
  const { reducedMotion, isLowEnd } = useEffects();
  const [enabled, setEnabled] = useState(false);
  const [hovering, setHovering] = useState(false);
  const dotRef = useRef<HTMLDivElement>(null);
  const trailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reducedMotion || isLowEnd) {
      setEnabled(false);
      return;
    }
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    if (!finePointer) return;
    setEnabled(true);

    let tx = -100;
    let ty = -100;
    let cx = -100;
    let cy = -100;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
      }
      const target = e.target as HTMLElement | null;
      const clickable = Boolean(target?.closest("a, button, [role='button'], input, select, textarea"));
      setHovering(clickable);
    };

    const tick = () => {
      cx += (tx - cx) * 0.16;
      cy += (ty - cy) * 0.16;
      if (trailRef.current) {
        trailRef.current.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      }
      raf = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [reducedMotion, isLowEnd]);

  if (!enabled) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] hidden lg:block" aria-hidden="true">
      {/* Fading neon trail */}
      <div
        ref={trailRef}
        className={`fixed -left-4 -top-4 h-8 w-8 rounded-full border transition-all duration-200 ${
          hovering
            ? "scale-150 border-electriccyan bg-electriccyan/15 shadow-neon-cyan"
            : "scale-100 border-neongreen/50 bg-neongreen/10"
        }`}
      />
      {/* Glowing mini cricket ball core */}
      <div
        ref={dotRef}
        className={`fixed -left-1.5 -top-1.5 h-3 w-3 rounded-full transition-transform duration-150 ${
          hovering ? "scale-125 bg-cricketred shadow-neon-red" : "scale-100 bg-neongreen shadow-neon-green"
        }`}
      />
    </div>
  );
}
