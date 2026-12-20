import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        void: "#05070A",
        pitch: {
          950: "#05070A",
          900: "#071411",
          800: "#0B3D2E",
          700: "#115440",
          600: "#176E54",
          500: "#1E8A6A",
        },
        neongreen: "#39FF88",
        electriccyan: "#00E5FF",
        floodlight: "#F5F7FA",
        cricketred: "#E10600",
        amberboard: "#39FF88",
      },
      fontFamily: {
        display: ["Orbitron", "Rajdhani", "system-ui", "sans-serif"],
        hud: ["Rajdhani", "Orbitron", "system-ui", "sans-serif"],
        sans: ["Inter", "Segoe UI", "system-ui", "-apple-system", "sans-serif"],
        mono: ["Rajdhani", "ui-monospace", "monospace"],
      },
      boxShadow: {
        "neon-green": "0 0 20px rgba(57, 255, 136, 0.35), inset 0 0 12px rgba(57, 255, 136, 0.12)",
        "neon-cyan": "0 0 20px rgba(0, 229, 255, 0.35), inset 0 0 12px rgba(0, 229, 255, 0.12)",
        "neon-red": "0 0 24px rgba(225, 6, 0, 0.45), inset 0 0 12px rgba(225, 6, 0, 0.15)",
      },
      backgroundImage: {
        "pitch-stripes":
          "repeating-linear-gradient(90deg, rgba(57,255,136,0.03) 0px, rgba(57,255,136,0.03) 48px, transparent 48px, transparent 96px)",
        "stadium-glow":
          "radial-gradient(ellipse at 20% 0%, rgba(57,255,136,0.16), transparent 55%), radial-gradient(ellipse at 80% 0%, rgba(0,229,255,0.14), transparent 55%)",
      },
    },
  },
  plugins: [],
};

export default config;
