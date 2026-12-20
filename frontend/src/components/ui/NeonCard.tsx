"use client";

import React, { useState } from "react";
import Tilt from "react-parallax-tilt";
import { RotateCw } from "lucide-react";
import { useEffects } from "@/lib/effects";

interface NeonCardProps {
  children: React.ReactNode;
  backContent?: React.ReactNode;
  className?: string;
  glow?: "green" | "cyan" | "red";
  enableTilt?: boolean;
}

export function NeonCard({
  children,
  backContent,
  className = "",
  glow = "green",
  enableTilt = true,
}: NeonCardProps) {
  const { reducedMotion, isLowEnd, haptic, playSfx } = useEffects();
  const [flipped, setFlipped] = useState(false);

  const borderGlow =
    glow === "cyan"
      ? "hover:border-electriccyan/70 hover:shadow-neon-cyan"
      : glow === "red"
      ? "hover:border-cricketred/70 hover:shadow-neon-red"
      : "hover:border-neongreen/70 hover:shadow-neon-green";

  const handleFlip = () => {
    if (!backContent) return;
    haptic(8);
    playSfx("tick");
    setFlipped((f) => !f);
  };

  const inner = (
    <div
      className={`hud-surface hud-scanlines hud-brackets ${borderGlow} ${className} ${
        backContent ? "cursor-pointer" : ""
      }`}
      onClick={backContent ? handleFlip : undefined}
    >
      {!flipped ? (
        <div className="relative z-10">
          {children}
          {backContent && (
            <div className="mt-2 flex items-center justify-end gap-1 text-[10px] font-hud uppercase tracking-wider text-electriccyan/80">
              <RotateCw className="h-3 w-3" /> Tap to flip stats
            </div>
          )}
        </div>
      ) : (
        <div className="relative z-10">
          {backContent}
          <div className="mt-2 flex items-center justify-end gap-1 text-[10px] font-hud uppercase tracking-wider text-neongreen/80">
            <RotateCw className="h-3 w-3" /> Tap to flip back
          </div>
        </div>
      )}
    </div>
  );

  if (reducedMotion || isLowEnd || !enableTilt) {
    return inner;
  }

  return (
    <Tilt
      tiltMaxAngleX={7}
      tiltMaxAngleY={7}
      glareEnable={true}
      glareMaxOpacity={0.14}
      glareColor={glow === "cyan" ? "#00E5FF" : glow === "red" ? "#E10600" : "#39FF88"}
      glarePosition="all"
      glareBorderRadius="16px"
      transitionSpeed={400}
      className="h-full"
    >
      {inner}
    </Tilt>
  );
}
