"use client";

import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import { useEffects } from "@/lib/effects";

export interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "cyan" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  shockwaveKey?: number;
  icon?: React.ReactNode;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
}

export function MagneticButton({
  children,
  className = "",
  variant = "primary",
  size = "md",
  loading = false,
  shockwaveKey = 0,
  icon,
  onClick,
  disabled,
  type = "button",
  ...rest
}: MagneticButtonProps) {
  const { reducedMotion, isLowEnd, playSfx, haptic } = useEffects();
  const ref = useRef<HTMLButtonElement>(null);
  const [ripples, setRipples] = useState<Ripple[]>([]);

  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springX = useSpring(rawX, { stiffness: 260, damping: 18, mass: 0.4 });
  const springY = useSpring(rawY, { stiffness: 260, damping: 18, mass: 0.4 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (reducedMotion || isLowEnd || disabled || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist < 90) {
      rawX.set(dx * 0.22);
      rawY.set(dy * 0.22);
    }
  };

  const handleMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (disabled || loading) return;
    haptic(10);
    playSfx("tick");
    if (!reducedMotion && ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const id = Date.now();
      setRipples((prev) => [...prev.slice(-2), { id, x: e.clientX - rect.left, y: e.clientY - rect.top }]);
      setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 620);
    }
    onClick?.(e);
  };

  const sizeCls =
    size === "sm"
      ? "min-h-[44px] px-3.5 py-2 text-xs"
      : size === "lg"
      ? "min-h-[50px] px-6 py-3.5 text-sm"
      : "min-h-[44px] px-5 py-2.5 text-sm";

  const variantCls = {
    primary:
      "bg-neongreen/95 text-void font-display font-bold shadow-neon-green hover:bg-neongreen",
    cyan:
      "bg-electriccyan/15 text-electriccyan border border-electriccyan/50 font-display font-bold hover:bg-electriccyan/25 shadow-neon-cyan",
    danger:
      "bg-cricketred/90 text-white font-display font-bold shadow-neon-red hover:bg-cricketred",
    ghost:
      "bg-white/5 dark:bg-white/5 text-[var(--text-primary)] border border-[var(--border-subtle)] hover:border-neongreen/60 font-semibold",
  }[variant];

  return (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      style={reducedMotion ? undefined : { x: springX, y: springY }}
      whileTap={reducedMotion ? undefined : { scale: 0.95 }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className={`group relative inline-flex items-center justify-center gap-2 rounded-xl overflow-hidden select-none transition-shadow disabled:opacity-45 disabled:cursor-not-allowed ${sizeCls} ${variantCls} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {/* Animated conic border glow on hover */}
      {!reducedMotion && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-[2px] rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
        >
          <span
            className="absolute inset-[-100%] conic-border-spin"
            style={{
              background:
                "conic-gradient(from 0deg, transparent 0%, #39FF88 22%, #00E5FF 42%, transparent 60%)",
            }}
          />
          <span className="absolute inset-[2px] rounded-[10px] bg-inherit" />
        </span>
      )}

      {/* Click neon ripples */}
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          initial={{ scale: 0, opacity: 0.7 }}
          animate={{ scale: 4.5, opacity: 0 }}
          transition={{ duration: 0.58, ease: "easeOut" }}
          style={{ left: r.x - 16, top: r.y - 16 }}
          className="pointer-events-none absolute h-8 w-8 rounded-full bg-electriccyan/45"
        />
      ))}

      {/* Success neon shockwave */}
      {shockwaveKey > 0 && !reducedMotion && (
        <motion.span
          key={shockwaveKey}
          initial={{ scale: 0.5, opacity: 0.9 }}
          animate={{ scale: 3.2, opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="pointer-events-none absolute inset-0 rounded-xl border-2 border-neongreen"
        />
      )}

      {/* Button content */}
      <span className="relative z-10 inline-flex items-center gap-2">
        {loading ? (
          <svg viewBox="0 0 24 24" className="h-4 w-4 animate-cricket-spin" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="#E10600" stroke="#F5F7FA" strokeWidth="1.5" />
            <path d="M6 7 C10 11, 13 14, 18 17" stroke="#F5F7FA" strokeWidth="1.5" strokeDasharray="2 2" fill="none" />
          </svg>
        ) : (
          icon && (
            <span className="transition-transform duration-200 group-hover:translate-x-0.5">
              {icon}
            </span>
          )
        )}
        <span>{children}</span>
      </span>
    </motion.button>
  );
}
