"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEffects } from "@/lib/effects";

const TEXT_INPUT_SELECTOR =
  'input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="range"]), textarea, [contenteditable="true"]';

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], select, summary, label[for], input[type="checkbox"], input[type="radio"], input[type="button"], input[type="submit"], input[type="reset"], input[type="file"], input[type="range"]';

export function CustomCursor() {
  const { reducedMotion } = useEffects();
  const [mountedFinePointer, setMountedFinePointer] = useState(false);

  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(pointer: fine)");
    const update = () => setMountedFinePointer(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!mountedFinePointer) {
      document.documentElement.classList.remove("pitchiq-cursor-hidden");
      return;
    }

    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot) return;

    let mouseX = -100;
    let mouseY = -100;
    let ringX = -100;
    let ringY = -100;
    let visible = false;
    let overText = false;
    let interactive = false;
    let pressed = false;
    let rafId = 0;

    const applyRingStyle = () => {
      if (!ring || reducedMotion) return;
      const size = pressed ? 22 : interactive ? 44 : 28;
      ring.style.width = `${size}px`;
      ring.style.height = `${size}px`;
      ring.style.marginLeft = `${-size / 2}px`;
      ring.style.marginTop = `${-size / 2}px`;
      ring.style.backgroundColor = interactive && !pressed ? "rgba(57, 255, 136, 0.10)" : "transparent";
      ring.style.borderColor = interactive ? "rgba(57, 255, 136, 0.75)" : "rgba(57, 255, 136, 0.40)";
    };

    const syncVisibility = () => {
      const show = visible && !overText;
      dot.style.opacity = show ? "1" : "0";
      if (ring) {
        ring.style.opacity = show && !reducedMotion ? "1" : "0";
      }
      document.documentElement.classList.toggle("pitchiq-cursor-hidden", show);
    };

    const onMouseMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        ringX = mouseX;
        ringY = mouseY;
        visible = true;
      }

      // Exact zero-lag dot position
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;

      const target = e.target as HTMLElement | null;
      const nextOverText = Boolean(target?.closest(TEXT_INPUT_SELECTOR));
      const nextInteractive = !nextOverText && Boolean(target?.closest(INTERACTIVE_SELECTOR));

      if (nextOverText !== overText) {
        overText = nextOverText;
      }
      if (nextInteractive !== interactive) {
        interactive = nextInteractive;
        applyRingStyle();
      }
      syncVisibility();
    };

    const onMouseDown = () => {
      if (!visible || overText) return;
      pressed = true;
      applyRingStyle();
    };

    const onMouseUp = () => {
      if (!pressed) return;
      pressed = false;
      applyRingStyle();
    };

    const onHide = () => {
      visible = false;
      pressed = false;
      applyRingStyle();
      syncVisibility();
    };

    const tick = () => {
      if (ring && !reducedMotion) {
        ringX += (mouseX - ringX) * 0.15;
        ringY += (mouseY - ringY) * 0.15;
        ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };

    applyRingStyle();
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mousedown", onMouseDown, { passive: true });
    window.addEventListener("mouseup", onMouseUp, { passive: true });
    document.documentElement.addEventListener("mouseleave", onHide);
    window.addEventListener("blur", onHide);

    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      document.documentElement.removeEventListener("mouseleave", onHide);
      window.removeEventListener("blur", onHide);
      if (rafId) cancelAnimationFrame(rafId);
      document.documentElement.classList.remove("pitchiq-cursor-hidden");
    };
  }, [mountedFinePointer, reducedMotion]);

  if (!mountedFinePointer) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999]" aria-hidden="true">
      {!reducedMotion && (
        <div
          ref={ringRef}
          style={{
            position: "fixed",
            left: 0,
            top: 0,
            width: 28,
            height: 28,
            marginLeft: -14,
            marginTop: -14,
            borderRadius: "9999px",
            border: "1.5px solid rgba(57, 255, 136, 0.40)",
            opacity: 0,
            willChange: "transform, width, height",
            transition:
              "width 140ms ease-out, height 140ms ease-out, margin 140ms ease-out, background-color 140ms ease-out, border-color 140ms ease-out, opacity 120ms ease-out",
          }}
        />
      )}
      <div
        ref={dotRef}
        style={{
          position: "fixed",
          left: 0,
          top: 0,
          width: 8,
          height: 8,
          marginLeft: -4,
          marginTop: -4,
          borderRadius: "9999px",
          backgroundColor: "#39FF88",
          opacity: 0,
          willChange: "transform",
          transition: "opacity 100ms ease-out",
        }}
      />
    </div>
  );
}
