"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { Globe2 } from "lucide-react";
import { api } from "@/lib/api";
import { useEffects } from "@/lib/effects";
import { useAchievements } from "@/lib/achievements";
import type { InsightsData } from "@/types/pitchiq";

const COUNTRY_COORDS: Record<string, [number, number]> = {
  India: [20.59, 78.96],
  Germany: [51.16, 10.45],
  England: [52.35, -1.17],
  Italy: [41.87, 12.56],
  Pakistan: [30.37, 69.34],
  Spain: [40.46, -3.74],
  Australia: [-25.27, 133.77],
  Sweden: [60.12, 18.64],
  "Sri Lanka": [7.87, 80.77],
  Bangladesh: [23.68, 90.35],
  Afghanistan: [33.93, 67.71],
  "South Africa": [-30.55, 22.93],
  "West Indies": [18.1, -66.5],
  "New Zealand": [-40.9, 174.88],
  "United Arab Emirates": [23.42, 53.84],
  "Czech Republic": [49.81, 15.47],
  Netherlands: [52.13, 5.29],
  Nepal: [28.39, 84.12],
  Zimbabwe: [-19.01, 29.15],
  Scotland: [56.49, -4.2],
  USA: [37.09, -95.71],
  Canada: [56.13, -106.34],
  "Ireland Republic": [53.14, -7.69],
};

interface GlobePin {
  country: string;
  position: [number, number, number];
  total: number;
  pinHeight: number;
  color: string;
}

function latLngToVec3(lat: number, lng: number, radius: number): [number, number, number] {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return [x, y, z];
}

function HologramGlobeScene({
  pins,
  onSelect,
  onHover,
}: {
  pins: GlobePin[];
  onSelect: (country: string) => void;
  onHover: (pin: GlobePin | null) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.16;
    }
  });

  return (
    <group ref={groupRef}>
      {/* Deep Void Earth Core */}
      <mesh>
        <sphereGeometry args={[1.65, 36, 36]} />
        <meshStandardMaterial
          color="#071B15"
          roughness={0.65}
          metalness={0.25}
          emissive="#0B3D2E"
          emissiveIntensity={0.45}
        />
      </mesh>

      {/* Neon Cyan Wireframe Lat/Lng Grid */}
      <mesh>
        <sphereGeometry args={[1.67, 24, 16]} />
        <meshBasicMaterial color="#00E5FF" wireframe transparent opacity={0.18} />
      </mesh>

      {/* Atmospheric Neon Rim Halo */}
      <mesh>
        <sphereGeometry args={[1.76, 32, 32]} />
        <meshBasicMaterial color="#39FF88" transparent opacity={0.07} side={THREE.BackSide} />
      </mesh>

      {/* Glowing Country Pins sized by player count */}
      {pins.map((pin) => {
        const dir = new THREE.Vector3(...pin.position).normalize();
        const tipPos = dir.clone().multiplyScalar(1.68 + pin.pinHeight);
        return (
          <group key={pin.country}>
            <mesh
              position={[tipPos.x, tipPos.y, tipPos.z]}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(pin.country);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHover(pin);
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                onHover(null);
                document.body.style.cursor = "auto";
              }}
            >
              <sphereGeometry args={[0.055 + pin.pinHeight * 0.14, 14, 14]} />
              <meshStandardMaterial
                color={pin.color}
                emissive={pin.color}
                emissiveIntensity={1.6}
              />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

export function GlobalCricketGlobe() {
  const router = useRouter();
  const { reducedMotion, isLowEnd, playSfx } = useEffects();
  const { unlock } = useAchievements();
  const [insights, setInsights] = useState<InsightsData | null>(null);
  const [hovered, setHovered] = useState<GlobePin | null>(null);

  useEffect(() => {
    api.getInsights().then(setInsights).catch(() => {});
  }, []);

  const pins: GlobePin[] = useMemo(() => {
    if (!insights) return [];
    const maxTotal = Math.max(...insights.roles_by_country.map((c) => c.total), 1);
    return insights.roles_by_country
      .filter((c) => COUNTRY_COORDS[c.country])
      .map((c) => {
        const [lat, lng] = COUNTRY_COORDS[c.country];
        return {
          country: c.country,
          position: latLngToVec3(lat, lng, 1.68),
          total: c.total,
          pinHeight: 0.06 + (c.total / maxTotal) * 0.24,
          color: c.total > 700 ? "#39FF88" : "#00E5FF",
        };
      });
  }, [insights]);

  const handleSelectCountry = (country: string) => {
    playSfx("tick");
    unlock("globe_trotter");
    router.push(`/players?country=${encodeURIComponent(country)}`);
  };

  return (
    <div className="hud-surface hud-scanlines hud-brackets p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-display uppercase tracking-widest text-neongreen">
            <Globe2 className="h-3.5 w-3.5" /> 3D Global Cricket Telemetry
          </div>
          <h2 className="font-display text-lg font-bold mt-0.5">Interactive World Player Map</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Drag to rotate the hologram globe. Click any glowing country pin to filter the Player Explorer.
          </p>
        </div>
        {hovered && (
          <div className="rounded-xl bg-void/90 border border-neongreen/60 px-3.5 py-2 text-xs font-hud text-floodlight">
            <span className="text-neongreen font-bold">{hovered.country}</span> •{" "}
            <span className="text-electriccyan">{hovered.total.toLocaleString()} players</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 relative rounded-2xl bg-void/75 border border-electriccyan/25 overflow-hidden h-[340px] flex items-center justify-center">
          {!reducedMotion && !isLowEnd && pins.length > 0 ? (
            <Canvas
              dpr={[1, 1.5]}
              camera={{ position: [0, 0.4, 4.4], fov: 42 }}
              gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
            >
              <ambientLight intensity={0.6} />
              <pointLight position={[5, 5, 5]} intensity={2.2} color="#39FF88" />
              <pointLight position={[-5, -3, 3]} intensity={1.8} color="#00E5FF" />
              <HologramGlobeScene pins={pins} onSelect={handleSelectCountry} onHover={setHovered} />
              <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={0.6} />
            </Canvas>
          ) : (
            <div className="p-6 text-center space-y-2">
              <Globe2 className="h-12 w-12 mx-auto text-electriccyan opacity-80" />
              <p className="text-xs text-slate-400">
                Lightweight mode active — pick any nation on the right to filter the Explorer.
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-2">
          <div className="text-[11px] font-hud uppercase tracking-widest text-electriccyan">
            Top Nations (Click to Filter Explorer)
          </div>
          <div className="grid grid-cols-2 gap-2">
            {(insights?.roles_by_country || []).slice(0, 12).map((c) => (
              <button
                key={c.country}
                onClick={() => handleSelectCountry(c.country)}
                className="min-h-[44px] rounded-xl bg-white/5 hover:bg-neongreen/15 border border-white/10 hover:border-neongreen/60 px-3 py-2 text-left transition flex items-center justify-between gap-2"
              >
                <span className="text-xs font-semibold truncate">{c.country}</span>
                <span className="scoreboard-num text-xs text-neongreen font-bold">{c.total}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
