"use client";

import React, { useEffect, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import { useEffects } from "@/lib/effects";

function LeatherBallMesh({ spinBoost }: { spinBoost: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  const targetRot = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onMouse = (e: MouseEvent) => {
      targetRot.current.y = ((e.clientX / window.innerWidth) - 0.5) * 0.9;
      targetRot.current.x = ((e.clientY / window.innerHeight) - 0.5) * 0.6;
    };
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.gamma !== null && e.beta !== null) {
        targetRot.current.y = Math.max(-0.8, Math.min(0.8, e.gamma / 45));
        targetRot.current.x = Math.max(-0.6, Math.min(0.6, (e.beta - 45) / 60));
      }
    };
    window.addEventListener("mousemove", onMouse, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMouse);
      window.removeEventListener("deviceorientation", onTilt);
    };
  }, []);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const speed = spinBoost ? 11 : 0.65;
    groupRef.current.rotation.y += delta * speed;
    groupRef.current.rotation.x += (targetRot.current.x - groupRef.current.rotation.x) * 0.05;
    groupRef.current.rotation.z += (targetRot.current.y * 0.35 - groupRef.current.rotation.z) * 0.05;
  });

  return (
    <Float speed={2.2} rotationIntensity={0.4} floatIntensity={0.7}>
      <group ref={groupRef}>
        {/* Crimson Leather Core */}
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[1.45, 48, 48]} />
          <meshStandardMaterial
            color="#B50A0A"
            roughness={0.34}
            metalness={0.18}
            emissive="#3A0303"
            emissiveIntensity={0.35}
          />
        </mesh>

        {/* Primary White Stitched Seam */}
        <mesh rotation={[Math.PI / 2, 0.25, 0]}>
          <torusGeometry args={[1.455, 0.042, 16, 80]} />
          <meshStandardMaterial color="#F5F7FA" roughness={0.6} emissive="#39FF88" emissiveIntensity={0.2} />
        </mesh>

        {/* Secondary Parallel Seam Stitches */}
        <mesh rotation={[Math.PI / 2, 0.25, 0]} position={[0, 0.075, 0]}>
          <torusGeometry args={[1.445, 0.018, 12, 64]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0.25, 0]} position={[0, -0.075, 0]}>
          <torusGeometry args={[1.445, 0.018, 12, 64]} />
          <meshStandardMaterial color="#E2E8F0" roughness={0.5} />
        </mesh>

        {/* Neon Halo Orbit Ring */}
        <mesh rotation={[Math.PI / 3, 0.6, 0]}>
          <torusGeometry args={[1.95, 0.012, 8, 96]} />
          <meshBasicMaterial color="#00E5FF" transparent opacity={0.45} />
        </mesh>
      </group>
    </Float>
  );
}

function FallbackCricketBall({
  spinBoost,
  reducedMotion,
}: {
  spinBoost: boolean;
  reducedMotion: boolean;
}) {
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div className={`relative flex items-center justify-center ${reducedMotion ? "" : "animate-ball-float"}`}>
        {/* Rotating electric-cyan neon orbit halo */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute h-56 w-56 rounded-full border-2 border-electriccyan/50 shadow-[0_0_24px_rgba(0,229,255,0.35)] ${
            reducedMotion ? "" : "animate-orbit-tilt"
          }`}
        />
        {/* Rotating 3D-shaded red leather cricket ball */}
        <div
          className={`relative h-44 w-44 rounded-full shadow-[0_0_55px_rgba(225,6,0,0.55),inset_-18px_-18px_36px_rgba(0,0,0,0.65)] border-2 border-neongreen/50 ${
            reducedMotion ? "" : spinBoost ? "animate-cricket-spin" : "animate-ball-slow-spin"
          }`}
          style={{
            background: "radial-gradient(circle at 32% 30%, #FF3B30, #C8102E 52%, #5C0505 100%)",
          }}
        >
          <svg viewBox="0 0 180 180" className="w-full h-full">
            <path
              d="M 28 40 C 70 82, 110 112, 152 146"
              stroke="#F5F7FA"
              strokeWidth="5"
              strokeDasharray="8 6"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M 38 30 C 80 72, 120 102, 162 136"
              stroke="#39FF88"
              strokeWidth="2.5"
              strokeDasharray="5 7"
              strokeLinecap="round"
              fill="none"
              opacity="0.8"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

export function CricketBall3D({ spinBoost = false }: { spinBoost?: boolean }) {
  const { isLowEnd, reducedMotion } = useEffects();

  if (isLowEnd || reducedMotion) {
    return <FallbackCricketBall spinBoost={spinBoost} reducedMotion={reducedMotion} />;
  }

  return (
    <div className="w-full h-full min-h-[240px]">
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 4.6], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <ambientLight intensity={0.45} />
        <directionalLight position={[4, 5, 5]} intensity={1.8} color="#F5F7FA" />
        <pointLight position={[-4, 2, 2]} intensity={3.2} color="#39FF88" />
        <pointLight position={[4, -3, -2]} intensity={2.6} color="#00E5FF" />
        <LeatherBallMesh spinBoost={spinBoost} />
      </Canvas>
    </div>
  );
}
