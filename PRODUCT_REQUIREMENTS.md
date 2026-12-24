# HolidayVerse 2026 — Product Requirements Document

**Status:** Baseline Approved (Phase 1)  
**Governing Standard:** [.agents/skills/holidayverse-engineering/SKILL.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/SKILL.md)

---

## 1. Product Vision & Principles

HolidayVerse 2026 is a warm, heartfelt, public 3D digital Christmas and New Year village—not a generic seasonal landing page.

1. **Emotion First:** Every destination exists to create a sincere, meaningful human moment.
2. **Public Exploration Without Friction:** No registration or login is required to explore the village, read letters, draw mystery gifts, or view approved wishes and gratitude.
3. **Desktop & Mobile First-Class:** Responsive layout, dual-thumb mobile joystick/camera controls, and accessible touch targets (`>= 44×44px`).
4. **Accessible & Performant:** Respects `prefers-reduced-motion`, never autoplays audio unexpectedly, provides `Low`/`Medium`/`High` graphics presets, and provides an accessible 2D fallback when WebGL is unavailable.
5. **Curated & Moderated:** Editorial messages are reviewed (never AI-improvised psychological claims at runtime); public user submissions require server-side validation, rate limiting, and moderation before public display.

---

## 2. Eight Village Destinations

| # | Destination | Primary Purpose | Current Status |
|---|---|---|---|
| 1 | **Christmas Village** | Central plaza, Christmas tree, radial paths, signposts, orientation hub | Planned (Phase 2–3) |
| 2 | **The Letter House** | *Letters You Needed* — centerpiece 3D desk/envelope handoff to accessible 2D letter reader across 8 curated categories | Planned (Phase 4) |
| 3 | **New Year's Observatory** | Authoritative `Asia/Manila` (UTC+8) countdown to `2027-01-01T00:00:00+08:00`, fireworks, welcome experience, resolutions | Planned (Phase 5A) |
| 4 | **The Cozy Cabin** | Animated hearth fireplace, opt-in ambient audio soundscape, relaxation controls | Planned (Phase 5B) |
| 5 | **Mystery Gift Workshop** | Curated mystery gifts with reveal animations, categories, availability windows, duplicate avoidance | Planned (Phase 5C) |
| 6 | **The Wishing Garden** | Anonymous wish submission (`private` or `public`), moderation gate, glowing-star visualization for approved public wishes | Planned (Phase 5D) |
| 7 | **Kindness Square** | Gratitude wall, appreciation notes, kindness chain, reporting, pagination, spam/moderation controls | Planned (Phase 5E) |
| 8 | **Memory Lane** | 2026 recap, scrapbook, hardened photo upload pipeline, private server-protected time capsules | Planned (Phase 5F) |

---

## 3. Centerpiece Requirements — *Letters You Needed*

- **Eight Curated Categories:**
  1. *For the Tired* (`for-the-tired`)
  2. *For the Lonely* (`for-the-lonely`)
  3. *For the Dreamers* (`for-the-dreamers`)
  4. *For the Overthinkers* (`for-the-overthinkers`)
  5. *For the Strong Ones* (`for-the-strong-ones`)
  6. *New Beginnings* (`new-beginnings`)
  7. *Christmas Greetings* (`christmas-greetings`)
  8. *Love and Appreciation* (`love-and-appreciation`)
- **State Machine:** `IDLE → SELECTED → OPENING → REVEALING → READING → ACTIONS → CLOSING → IDLE` with safe `Escape` cancellation and API-failure recovery from every non-`IDLE` state.
- **Presentation:** 3D approach and envelope animation transitioning smoothly to a crisp, high-contrast 2D HTML reading overlay (never long text on 3D surfaces) with progressive reveal, instant full-letter button, and reduced-motion compliance.
- **Actions:** Save locally (explicitly labeled device-only), Copy, Share public letter link (`/letters/{publicId}` exposing only that published letter), Read Another (avoiding immediate repeats), Close.

---

## 4. Non-Functional Requirements

- **Performance Goals (To Be Measured via Real-Device Profiling in Phase 7):** Target 60 FPS desktop / >= 30 FPS supported mobile; zero unbounded GPU/JS heap leaks on scene transitions; compressed GLB/KTX2 assets and instanced props.
- **Security & Privacy (OWASP):** Server-side validation/authorization, zero exposed sequential IDs (opaque ULIDs only), private wishes/capsules protected by hashed server tokens, non-executable sanitized uploads, Sanctum SPA admin auth + RBAC + audit logs.
- **Initial Playable Release Gate (Milestone M1):** Complete Central Village, complete Letter House, and honest working entry points or milestone notices for the remaining destinations—never presenting unfinished interiors as finished.
