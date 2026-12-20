"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Howl } from "howler";

/**
 * Generates tiny procedural PCM WAV data URIs so Howler.js plays crisp cricket SFX
 * (stadium floodlight clunk, UI tick, willow bat crack, crowd cheer, VS lightning zap)
 * with zero external audio downloads or copyright issues.
 */
function buildWavDataUri(samples: Float32Array, sampleRate = 22050): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  const bytes = new Uint8Array(buffer);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(bin)}`;
}

function makeTickWav(): string {
  const sr = 22050;
  const len = Math.floor(sr * 0.045);
  const data = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.exp(-t * 95);
    data[i] = Math.sin(2 * Math.PI * 1320 * t) * env * 0.25;
  }
  return buildWavDataUri(data, sr);
}

function makeClunkWav(): string {
  const sr = 22050;
  const len = Math.floor(sr * 0.18);
  const data = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.exp(-t * 22);
    data[i] = (Math.sin(2 * Math.PI * 110 * t) * 0.65 + (Math.random() * 2 - 1) * 0.15) * env;
  }
  return buildWavDataUri(data, sr);
}

function makeBatCrackWav(): string {
  const sr = 22050;
  const len = Math.floor(sr * 0.14);
  const data = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.exp(-t * 42);
    const tone = Math.sin(2 * Math.PI * 640 * t) * 0.5 + Math.sin(2 * Math.PI * 1480 * t) * 0.3;
    const snap = (Math.random() * 2 - 1) * Math.exp(-t * 140) * 0.6;
    data[i] = (tone + snap) * env * 0.7;
  }
  return buildWavDataUri(data, sr);
}

function makeCheerWav(): string {
  const sr = 22050;
  const len = Math.floor(sr * 0.75);
  const data = new Float32Array(len);
  let lp = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.sin(Math.min(1, t / 0.15) * (Math.PI / 2)) * Math.exp(-Math.max(0, t - 0.2) * 3.5);
    const white = Math.random() * 2 - 1;
    lp = lp * 0.86 + white * 0.14;
    const chime = Math.sin(2 * Math.PI * 523.25 * t) * 0.12 + Math.sin(2 * Math.PI * 659.25 * t) * 0.1;
    data[i] = (lp * 0.55 + chime) * env * 0.65;
  }
  return buildWavDataUri(data, sr);
}

function makeZapWav(): string {
  const sr = 22050;
  const len = Math.floor(sr * 0.22);
  const data = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const freq = 920 - t * 2800;
    const env = Math.exp(-t * 18);
    data[i] = (Math.sin(2 * Math.PI * Math.max(80, freq) * t) * 0.4 + (Math.random() * 2 - 1) * 0.25) * env;
  }
  return buildWavDataUri(data, sr);
}

type SfxName = "tick" | "clunk" | "batCrack" | "cheer" | "zap";

interface EffectsContextValue {
  reducedMotion: boolean;
  setReducedMotion: (v: boolean) => void;
  toggleReducedMotion: () => void;
  isLowEnd: boolean;
  soundEnabled: boolean;
  toggleSound: () => void;
  playSfx: (name: SfxName) => void;
  haptic: (ms?: number) => void;
}

const EffectsContext = createContext<EffectsContextValue>({
  reducedMotion: false,
  setReducedMotion: () => {},
  toggleReducedMotion: () => {},
  isLowEnd: false,
  soundEnabled: false,
  toggleSound: () => {},
  playSfx: () => {},
  haptic: () => {},
});

export function EffectsProvider({ children }: { children: React.ReactNode }) {
  const [reducedMotion, setReducedMotionState] = useState(false);
  const [isLowEnd, setIsLowEnd] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const soundsRef = useRef<Partial<Record<SfxName, Howl>>>({});

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const savedReduce = localStorage.getItem("pitchiq-reduce-effects");
    if (savedReduce === "true" || (savedReduce === null && mq.matches)) {
      setReducedMotionState(true);
    }

    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;
    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as unknown as { deviceMemory?: number }).deviceMemory || 8;
    // Only genuinely weak hardware counts as low-end: most laptops have 4 cores,
    // and Chrome caps deviceMemory at 8, so "<= 4" switched off the 3D scene on
    // ordinary machines. Phones still get the lightweight fallbacks.
    setIsLowEnd(isMobile || cores <= 2 || mem <= 2);

    const onChange = (e: MediaQueryListEvent) => {
      if (localStorage.getItem("pitchiq-reduce-effects") === null) {
        setReducedMotionState(e.matches);
      }
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const ensureSounds = useCallback(() => {
    if (soundsRef.current.tick) return;
    soundsRef.current = {
      tick: new Howl({ src: [makeTickWav()], volume: 0.35 }),
      clunk: new Howl({ src: [makeClunkWav()], volume: 0.45 }),
      batCrack: new Howl({ src: [makeBatCrackWav()], volume: 0.55 }),
      cheer: new Howl({ src: [makeCheerWav()], volume: 0.4 }),
      zap: new Howl({ src: [makeZapWav()], volume: 0.45 }),
    };
  }, []);

  const setReducedMotion = (v: boolean) => {
    setReducedMotionState(v);
    localStorage.setItem("pitchiq-reduce-effects", String(v));
  };

  const toggleReducedMotion = () => setReducedMotion(!reducedMotion);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (next) {
        ensureSounds();
        soundsRef.current.tick?.play();
      }
      return next;
    });
  };

  const playSfx = useCallback(
    (name: SfxName) => {
      if (!soundEnabled) return;
      ensureSounds();
      soundsRef.current[name]?.play();
    },
    [soundEnabled, ensureSounds]
  );

  const haptic = useCallback((ms = 10) => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore unsupported browsers
      }
    }
  }, []);

  return (
    <EffectsContext.Provider
      value={{
        reducedMotion,
        setReducedMotion,
        toggleReducedMotion,
        isLowEnd,
        soundEnabled,
        toggleSound,
        playSfx,
        haptic,
      }}
    >
      {children}
    </EffectsContext.Provider>
  );
}

export const useEffects = () => useContext(EffectsContext);
