"use client";

import React, { useState } from "react";

interface PlayerAvatarProps {
  name: string;
  imagePath?: string | null;
  hasPhoto?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
}

const SIZE_CLASSES = {
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-sm",
  lg: "h-16 w-16 text-lg",
  xl: "h-24 w-24 text-2xl",
};

const PALETTE = [
  "bg-pitch-800 text-amberboard border-amberboard/40",
  "bg-cricketred/90 text-white border-amberboard/40",
  "bg-emerald-800 text-white border-emerald-400/40",
  "bg-teal-900 text-amberboard border-teal-400/40",
  "bg-slate-800 text-amberboard border-amberboard/40",
];

function initials(name: string): string {
  const parts = (name || "PI").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) % PALETTE.length;
  }
  return PALETTE[Math.abs(h) % PALETTE.length];
}

export function PlayerAvatar({ name, imagePath, hasPhoto, size = "md" }: PlayerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage =
    Boolean(hasPhoto) &&
    Boolean(imagePath) &&
    !String(imagePath).toLowerCase().includes("placeholder") &&
    !imgFailed;

  if (showImage && imagePath) {
    return (
      <img
        src={imagePath}
        alt={name}
        onError={() => setImgFailed(true)}
        loading="lazy"
        className={`${SIZE_CLASSES[size]} shrink-0 rounded-full object-cover border-2 border-amberboard/40 bg-pitch-900`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${SIZE_CLASSES[size]} ${hashColor(
        name
      )} shrink-0 rounded-full border-2 flex items-center justify-center font-bold tracking-wider select-none`}
    >
      {initials(name)}
    </div>
  );
}
