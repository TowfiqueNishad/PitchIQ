# PitchIQ QA & Automated Test Report

**Date:** 2026-12-20  
**Scope:** Full-stack backend (`pytest`), ML parity (`CatBoost` untouched), frontend static analysis (`ESLint`, `TypeScript`, `next build`), cross-viewport Playwright E2E (`1440×900` desktop & `390×844` mobile in Dark & Light modes), `@axe-core/playwright` WCAG AA accessibility audit, and Lighthouse Mobile performance audit.

---

## 1. Issues Found & Fixes Applied

| # | Area | Issue Found | Fix Applied | Status |
|---|------|-------------|-------------|--------|
| 1 | Custom Cursor | Old cursor had a lagging trail, re-rendered React state on mousemove, and hid native text caret over inputs | Replaced [CustomCursor.tsx](frontend/src/components/CustomCursor.tsx) with a zero-rerender `requestAnimationFrame` 8px `#39FF88` dot + 28px eased ring (`lerp 0.15`), 44px hover expand / 22px mousedown shrink, auto-hide over text inputs & window leave, dot-only under `prefers-reduced-motion`, and `@media (pointer: fine)` guarded CSS in [globals.css](frontend/src/app/globals.css) | Fixed |
| 2 | ESLint | `npm run lint` prompted interactively due to missing `.eslintrc.json`; `StadiumIntro.tsx` had a missing `isLowEnd` hook dependency | Added [frontend/.eslintrc.json](frontend/.eslintrc.json) (`next/core-web-vitals`) and fixed `useEffect` deps in [StadiumIntro.tsx](frontend/src/components/hero/StadiumIntro.tsx) | Fixed |
| 3 | Accessibility (Desktop Sidebar) | Axe `label-content-name-mismatch` on 3 sidebar buttons (`Quick Search`, `Badges`, `BN/EN`) caused 16 desktop failures | Removed conflicting `aria-label` attributes in [AppShell.tsx](frontend/src/components/AppShell.tsx) so accessible names match visible text | Fixed |
| 4 | Accessibility (Dark/Light Contrast) | Axe `color-contrast` violations: GSAP caption starting at `opacity: 0.25` in `ScrollPitchStory.tsx`; `text-cricketred` small label on `/compare`; `text-emerald-500` on light surfaces in `/insights` and `/api-docs` | Raised initial caption opacity to `0.9` in [ScrollPitchStory.tsx](frontend/src/components/hero/ScrollPitchStory.tsx); switched `/compare` eyebrow to `text-red-700 dark:text-rose-400`; switched `/insights` & `/api-docs` badges to `text-emerald-700`/`text-emerald-800` in light mode | Fixed |
| 5 | Mobile Performance (Lighthouse) | Initial Lighthouse Mobile Performance was **57** (`LCP 5.3s`, `TBT 380ms`, `CLS 0.272`) due to `StadiumIntro` blocking initial LCP on mobile, initial `y: 12` hero slide, `PageTransition` fading initial mount, and eager `tsParticles` init on mobile | Auto-skipped `StadiumIntro` and `tsParticles` on mobile/low-end; deferred desktop particles by 1.2s; set `initial={false}` on `PageTransition`; rendered Hero `<section>` statically at `opacity: 1` with a fixed-size SVG fallback for `CricketBall3D` | Fixed |
| 6 | Backend Test Coverage | Added explicit 404/400 error tests for `/players/{id}/similar`, `/teams/{id}`, `/compare`, `/squad/analyze`, and non-CSV `/predict/batch` | Added `test_error_status_codes_on_bad_ids_and_files` in [backend/tests/test_api.py](backend/tests/test_api.py) | Fixed |

---

## 2. Final Verification Results

| Suite | Command | Result |
|-------|---------|--------|
| ML Parity + Backend API | `python -m backend.seed --force && python -m pytest -q` | **PASS** — `19,109 players, 78 teams` seeded; **27 passed** (`0 failed`) |
| Frontend ESLint | `cd frontend && npm run lint` | **PASS** — `0 errors, 0 warnings` |
| Frontend TypeScript | `cd frontend && npx tsc --noEmit` | **PASS** — `0 errors` |
| Frontend Production Build | `cd frontend && npm run build` | **PASS** — All 12 static & dynamic routes compiled cleanly |
| Playwright E2E + Axe WCAG AA | `cd frontend && npx playwright test` | **PASS** — **45 passed, 0 failed** (1 mobile-only test skipped on desktop) across `1440×900` & `390×844` in Dark & Light themes |
| Lighthouse Mobile (`/`) | `lighthouse http://localhost:3000 --form-factor=mobile` | **PASS** — **Performance: 100/100**, **Accessibility: 100/100** (`FCP 0.9s`, `LCP 0.9s`, `TBT 30ms`, `CLS 0.025`) |
