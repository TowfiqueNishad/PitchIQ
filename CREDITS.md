# PitchIQ Credits & Open-Source Licenses

All fonts, graphics, sound effects, 3D geometries, and frontend libraries used in PitchIQ's **Floodlit Neon** interface are free, open-source, or procedurally generated in-code.

## Fonts (Self-Hosted via Fontsource — SIL Open Font License 1.1)
- **Orbitron** (`@fontsource/orbitron`) — Matt McInerney, SIL OFL 1.1. Used for headings and scoreboard typography.
- **Rajdhani** (`@fontsource/rajdhani`) — Indian Type Foundry, SIL OFL 1.1. Used for HUD labels, telemetry, and navigation.
- **Inter** (`@fontsource/inter`) — Rasmus Andersson, SIL OFL 1.1. Used for body copy and tables.

## Audio / Sound Effects
- All cricket & HUD sound effects (stadium floodlight switch-on clunk, soft UI tick, bat crack, crowd cheer burst, VS lightning zap) are **procedurally synthesized at runtime** into in-memory PCM WAV data URIs and played through **Howler.js** (MIT License). Zero third-party copyrighted audio files are bundled.

## 3D, Motion, & UI Libraries
- **Next.js 14** & **React 18** — MIT License
- **Tailwind CSS** — MIT License
- **Framer Motion** — MIT License
- **GSAP + ScrollTrigger** — Standard "No Charge" GSAP License (https://gsap.com/licensing/)
- **Three.js**, **@react-three/fiber**, **@react-three/drei** — MIT License (3D Cricket Ball & Holographic 3D Globe)
- **@tsparticles/react** & **@tsparticles/slim** — MIT License
- **react-parallax-tilt** — MIT License
- **canvas-confetti** — ISC License
- **html-to-image** — MIT License
- **lottie-react** — MIT License
- **Recharts** — MIT License
- **Lucide Icons** (`lucide-react`) — ISC License

## Datasets
- Sportmonks original course dataset (`data/players_data_with_all_info.csv`, `data/teams.csv`)
- ESPNcricinfo / Cricsheet metadata via the R `cricketdata` package (`data/players_extra_cricinfo.csv`, GPL-3) — see `DATA_SOURCES.md`.
