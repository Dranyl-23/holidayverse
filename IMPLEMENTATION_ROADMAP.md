# HolidayVerse 2026 — Prioritized Implementation Roadmap

**Document Type:** 8-Phase Engineering Execution Plan  
**Status:** `[PHASES 1–7 COMPLETED & VERIFIED; PHASE 8 DEPLOYMENT PACKAGE READY FOR LIVE VPS CUTOVER (DEC 25, 2026)]`  
**Prepared By:** Lead Software Architect & Senior Engineering Analyst  
**Progress Baseline:** Phases 1–7 Verified + Phase 8 Production Infrastructure, Scripts, Restore Drill & Runbook Ready  
**Companion Documents:** [PROJECT_ANALYSIS.md](file:///d:/Coding%20Files/HolidayVerse/PROJECT_ANALYSIS.md), [SYSTEM_ARCHITECTURE.md](file:///d:/Coding%20Files/HolidayVerse/SYSTEM_ARCHITECTURE.md), [TECHNICAL_DEBT_REPORT.md](file:///d:/Coding%20Files/HolidayVerse/TECHNICAL_DEBT_REPORT.md), [RISK_ASSESSMENT.md](file:///d:/Coding%20Files/HolidayVerse/RISK_ASSESSMENT.md)

---

## 1. Roadmap Overview & Dependency Graph

Implementation proceeds through eight gated phases. No phase may be marked complete until its functional behavior, automated tests, real integration (never mock-only), error recovery, and documentation criteria are verified.

```mermaid
flowchart LR
    P0["Gate 0: Sign-Off\nDecisions D-1..D-8"] --> P1["Phase 1\nFoundation & Architecture"]
    P1 --> P2["Phase 2\n3D World & Environment"]
    P1 --> P6Prep["Backend Core & Auth\n(Starts Late Phase 1)"]
    P2 --> P3["Phase 3\nPlayer Controller &\nInteraction Engine"]
    P3 --> P4["Phase 4\nLetters You Needed\n(Centerpiece)"]
    P6Prep --> P4
    P4 --> M1{{"Milestone M1:\nInitial Playable Release"}}
    M1 --> P5["Phase 5\nRemaining 6 Destinations"]
    P4 --> P6["Phase 6\nBackend, CMS &\nAdministration"]
    P5 --> P6
    P6 --> P7["Phase 7\nOptimization, Security &\nFull QA"]
    P7 --> P8["Phase 8\nProduction Deployment"]
```

### 1.1 Schedule Reality & Release Strategy Note

- **Verified Date Context:** The local system clock is **December 24, 2026**—seven days before the **January 1, 2027 (`Asia/Manila`)** New Year's Observatory milestone.
- **Full-Scope Reality:** Building a reliable, secure, mobile-performant 3D world with 8 full destinations, bespoke assets, moderation CMS, and full QA typically spans **6–10 focused engineering weeks** (or 3–5 weeks with parallel specialized agents and pre-sourced assets).
- **Two Viable Release Tracks (Pending Owner Decision `D-1`):**
  - **Track A (Full Production Release — Recommended if launch date is flexible):** Execute Phases 1–8 sequentially with full polish across all 8 destinations before public launch.
  - **Track B (Phased Holiday Soft Launch — If targeting late Dec 2026 / Jan 1, 2027):** Prioritize **Milestone M1** (Phases 1–4 + New Year's Observatory live server-synced countdown + minimal admin publishing + Phase 7 security gate + Phase 8 deployment), explicitly labeling uncompleted interiors as upcoming seasonal openings—never presenting incomplete features as done—then roll out the remaining destinations in Phase 5 immediately afterward.

---

## 2. Phase-by-Phase Execution Plan

---

### Phase 1: Foundation and Architecture

**Objective:** Establish version control, fix skill placement, scaffold the approved frontend and backend workspaces, lock shared TypeScript/API contracts, resolve local toolchain gaps, and establish CI quality gates.

- **Dependencies / Prerequisites:**
  - Project-lead approval of Decisions `D-1` through `D-8` in [PROJECT_ANALYSIS.md](file:///d:/Coding%20Files/HolidayVerse/PROJECT_ANALYSIS.md).
  - Local MySQL 8.0 service verified running and XAMPP `php.ini` updated to enable `gd` and `intl` (`TD-03`).
- **Affected Modules & Agent Ownership:**
  - `Architect`: Repo layout, Git init, `.agents/skills/holidayverse-engineering/` relocation, `frontend/src/contracts/`, `AGENT_COORDINATION.md`, CI workflow.
  - `3D / Frontend Engineer`: `frontend/` Vue 3 + TypeScript + Vite + Pinia + Vue Router + Three.js + GSAP + `@dimforge/rapier3d-compat` + `zod` + self-hosted Draco/Meshopt/KTX2 decoders + design tokens (`src/styles/`) + WebGL capability probe + app shell.
  - `Backend Engineer`: `backend/` Laravel installation, MySQL 8.0 connection, `/api/v1/health` and `/api/v1/world/config` endpoints, uniform JSON envelope & exception handler, PHPStan/Pint/Pest setup.
- **Deliverables:**
  1. Initialized Git repository with strict `.gitignore` and `.gitattributes` (LF endings).
  2. Engineering skill placed cleanly at `.agents/skills/holidayverse-engineering/`.
  3. Runnable `frontend/` (Vite dev server + strict `tsc --noEmit` + ESLint + Vitest) and `backend/` (Laravel API + Pest + Larastan + Pint).
  4. Versioned shared contracts (`DestinationId`, `SceneLifecycle`, `InteractableContract`, `PlayerInputState`, `ApiEnvelope`, `PublishedLetter` + Zod parsers).
  5. Verified local Vite proxy (`/api` → Laravel) returning live MySQL-backed `/api/v1/health` and `/api/v1/world/config`.
  6. Core docs initialized: root `README.md`, `PRODUCT_REQUIREMENTS.md`, `AGENT_COORDINATION.md`, `CHANGELOG.md`.
- **Risks & Mitigations:**
  - *PHP 8.5 / Node 25 compatibility failures (`TD-04`):* Run `composer install`, `npm install`, `vitest`, and Rapier WASM smoke test on Day 1; pin compatible versions or switch to LTS runtime immediately if any native dependency fails.
  - *Contract drift between frontend & backend:* Freeze `frontend/src/contracts/` and OpenAPI/JSON envelope specs before Phase 2/4 parallel work starts.
- **Acceptance Criteria:**
  - [ ] `git status` clean with initial baseline commit and `.gitignore` blocking `.env`, `node_modules`, `vendor`.
  - [ ] `php -m` confirms `pdo_mysql`, `gd`, `intl`, `fileinfo`, `mbstring`, `openssl`, `exif`.
  - [ ] `npm run typecheck`, `npm run lint`, `npm run test:unit`, and `npm run build` pass in `frontend/`.
  - [ ] `php artisan test`, `vendor/bin/pint --test`, and `vendor/bin/phpstan analyse` pass in `backend/`.
  - [ ] Frontend boots in browser, probes WebGL capability, and renders live `/api/v1/world/config` data from Laravel + MySQL.

---

### Phase 2: 3D World and Environment

**Objective:** Build the centralized Three.js world engine, asset/disposal pipeline, Christmas Village central plaza, eight destination landmark footprints with signposts, modular snow/lighting/audio systems, graphics quality presets, and 2D WebGL fallback.

- **Dependencies / Prerequisites:**
  - Phase 1 complete; 3D asset sourcing decision (`D-4`) approved; `frontend/public/assets/manifest.json` initialized with licensed models or procedural geometry specs.
- **Affected Modules & Agent Ownership:**
  - `3D Engineer`: `world/core/` (`WorldManager`, `SceneManager`, `AssetManager`, `ResourceTracker`), single RAF loop, visibility pause, context-loss recovery, quality preset runtime switcher.
  - `Environment Engineer`: `world/environment/` (`EnvironmentManager`, lighting rig, fog, instanced snow particles, `AudioManager` opt-in ambience), `world/scenes/VillagePlazaScene.ts`, 8 landmark exterior structures, paths, signposts, perimeter boundary visuals.
  - `Experience Engineer`: Loading progress overlay, error/retry UI, Settings panel (Low/Medium/High presets, sound toggle, reduced-motion toggle), `features/fallback2d/` accessible 2D village map.
- **Deliverables:**
  1. Single `WebGLRenderer` + single controlled RAF loop (`dt <= 0.05s`, pauses when `document.hidden`).
  2. `AssetManager` supporting GLB + Draco/Meshopt + KTX2 with progress events, caching, and recoverable error handling.
  3. `ResourceTracker` verifying zero GPU geometry/material/texture leaks on scene unload.
  4. Complete Christmas Village central plaza with central Christmas tree, radial cobblestone paths, warm lanterns (`InstancedMesh`), readable signposts, and all 8 landmark exteriors positioned per spatial topology.
  5. Modular snow system, warm magical lighting/fog, and strictly opt-in `AudioManager` (never autoplays).
  6. Working `Low` / `Medium` / `High` graphics presets persisted in `localStorage`.
  7. Usable 2D fallback mode verified when WebGL is disabled/unavailable.
  8. Docs: `WORLD_DESIGN_SPECIFICATION.md`, `3D_ENGINEERING_GUIDE.md`.
- **Risks & Mitigations:**
  - *Excessive draw calls or VRAM usage on mobile:* Enforce instancing for trees/lamps/snow, reuse shared materials, bake static lighting where feasible, and log `renderer.info` stats in dev HUD from Day 1.
  - *Asset licensing ambiguity:* Require every third-party model/texture/audio file to have an entry (source, license, attribution) in `assets/manifest.json` before merging.
- **Acceptance Criteria:**
  - [ ] Exactly one `WebGLRenderer` and one `requestAnimationFrame` loop exist across the entire codebase.
  - [ ] Switching tabs pauses simulation/rendering; returning does not cause physics/snow jump.
  - [ ] Unloading and reloading `VillagePlazaScene` 5 times leaves `renderer.info.memory.geometries` and `.textures` stable (no monotonic growth).
  - [ ] Changing between `Low`, `Medium`, and `High` presets visibly updates DPR cap, shadows, and snow count without reloading the page.
  - [ ] Audio remains silent on page load until visitor explicitly enables sound.
  - [ ] Disabling WebGL cleanly activates the accessible 2D fallback without console crashes.

---

### Phase 3: Player Controller and Interaction Engine

**Objective:** Deliver smooth, frame-rate-independent third-person exploration across desktop and mobile with Rapier 3D collision, anti-clipping camera, and the unified interaction framework.

- **Dependencies / Prerequisites:**
  - Phase 2 complete (`WorldManager`, `SceneManager`, and `VillagePlazaScene` geometry ready).
- **Affected Modules & Agent Ownership:**
  - `3D Engineer`: `world/controls/` (`InputManager`, `DesktopInput`, `MobileInput`), `world/physics/` (`PhysicsManager` with Rapier 3D), `world/player/` (`PlayerController`, `CharacterAnimator`), `world/core/CameraManager.ts`, `world/interaction/` (`InteractionManager`).
  - `Experience Engineer`: Mobile virtual joystick + touch camera zone + contextual interact button (`>= 48×48px`), desktop prompt pill (`Press E`), pause/controls help overlay, accessible quick-navigation menu.
  - `Environment Engineer`: Simplified static collision proxies (cuboids/cylinders/bounds) for every building, fence, tree trunk, and village perimeter in `VillagePlazaScene`.
- **Deliverables:**
  1. Normalized `PlayerInputState` unifying WASD/Arrows/Mouse/E/Space/Esc and mobile dual-thumb joystick + touch look.
  2. Rapier 3D fixed-timestep (`60 Hz`) kinematic capsule character controller with acceleration/deceleration, smooth facing rotation, ground detection, stairs/slope handling, and `idle`/`walk`/`run`/`interact` animation blending.
  3. Collision-aware third-person `CameraManager` with pitch clamps, smooth damping, Rapier camera-obstruction pullback, and cancellable GSAP `transitionTo()` / `restorePreviousPose()`.
  4. `InteractionManager` with `enterRadius`/`exitRadius` hysteresis, nearest-eligible selection, input debouncing, single-active interaction lock, `Escape` cancellation, and unconditional `try/finally` control recovery.
  5. All 8 village landmark portals and plaza signposts wired as valid `InteractableContract` objects.
  6. Docs: `PLAYER_CONTROLLER_SPEC.md`, `INTERACTION_SYSTEM_SPEC.md`.
- **Risks & Mitigations:**
  - *Stuck movement keys on window blur or modal open:* Wire global `window.blur`, `visibilitychange`, and modal-lock hooks to zero all input axes immediately; cover with unit + E2E tests.
  - *Mobile touch camera conflicting with HUD/joystick:* Track distinct `pointerId`s and restrict touch-look listeners strictly to the non-UI canvas layer.
  - *Camera clipping inside cabin walls:* Tune Rapier camera shapecast radius (`0.22m`) and test tight corners and narrow doorways explicitly.
- **Acceptance Criteria:**
  - [ ] Movement distance over 2 seconds differs by `< 2%` between 30 FPS and 60+ FPS tests (frame-rate independent).
  - [ ] Character stops immediately when input ends or browser window loses focus.
  - [ ] Character cannot walk through any building, fence, or village boundary; camera never clips inside walls.
  - [ ] Standing at the boundary of overlapping interactables shows no prompt flicker; rapid `E` taps never trigger duplicate activations.
  - [ ] Simulated interaction error displays a recoverable toast and unlocks player movement + restores follow camera.
  - [ ] Mobile viewport (`390×844`) allows simultaneous joystick walk, camera orbit, and tapping HUD/Interact buttons without gesture conflicts.

---

### Phase 4: *Letters You Needed* (Centerpiece Experience)

**Objective:** Deliver the complete, production-quality flagship experience inside The Letter House—from 3D approach and envelope opening to curated server-side letter selection, accessible 2D reading, and privacy-safe sharing.

- **Dependencies / Prerequisites:**
  - Phase 3 complete (player navigation, camera transitions, interaction system).
  - Decision `D-5` resolved: initial curated, editorially reviewed letter corpus across all 8 required categories ready for seeding.
- **Affected Modules & Agent Ownership:**
  - `Backend Engineer`: `letter_categories` & `letters` migrations/models/seeders, `LetterSelectionService`, `GET /api/v1/letters/categories`, `GET /api/v1/letters/random`, `GET /api/v1/letters/{publicId}`, Pest unit/feature tests.
  - `Environment Engineer`: `LetterHouseScene` interior (warm study, candlelit letter desk, wax-sealed 3D envelope mesh, lighting, disposal).
  - `3D Engineer`: Camera close-up framing on desk + GSAP envelope unseal animation + reduced-motion bypass + safe scene transition plaza ↔ Letter House.
  - `Experience Engineer`: `letterStateMachine.ts` (full 8-state FSM: `IDLE → SELECTED → OPENING → REVEALING → READING → ACTIONS → CLOSING → IDLE`), category picker, accessible 2D letter reading `<dialog>` overlay, progressive text reveal + instant "Read full letter" button, actions (Save locally with device-only notice, Copy, Share `/letters/:publicId`, Read another, Close), public share route view.
- **Deliverables:**
  1. Complete MySQL schema & seeded editorial corpus spanning all 8 mandatory categories (*For the Tired, For the Lonely, For the Dreamers, For the Overthinkers, For the Strong Ones, New Beginnings, Christmas Greetings, Love and Appreciation*).
  2. Server-authoritative random letter API enforcing `status = 'published'`, category filter, recent-view `exclude[]` avoidance, small-category cycle reset, empty-category fallback, and explicit empty-state handling.
  3. Fully playable 3D Letter House destination with seamless transition from Christmas Village plaza and verified GPU disposal on exit.
  4. Verified 8-state FSM with cancellation (`Esc`) and API-error recovery from every non-`IDLE` state.
  5. Responsive, high-contrast 2D HTML letter overlay (zero long prose on 3D textures), progressive reveal, instant full-text toggle, and `prefers-reduced-motion` compliance.
  6. Standalone public share page (`/letters/{publicId}`) exposing only the published letter and zero visitor history.
  7. Docs: `LETTERS_ENGINE_SPEC.md`, initial `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `UI_UX_GUIDELINES.md`.
- **Risks & Mitigations:**
  - *Placeholder or unreviewed emotional text reaching release:* Enforce editorial review gate (`status = 'published'` requires reviewer sign-off); ship zero unreviewed placeholder messages.
  - *Player left permanently locked if `/letters/random` fails mid-animation:* Wrap `SELECTED → OPENING` in explicit error transition back to `IDLE` with camera restore and retry CTA.
- **Acceptance Criteria:**
  - [ ] All 8 categories exist in MySQL and serve reviewed published letters through real Laravel API endpoints.
  - [ ] Unit tests verify every valid/invalid FSM transition, `Esc` cancel recovery, and `LetterSelectionService` exclusion + fallback logic.
  - [ ] Opening a letter executes 3D camera transition → envelope open → readable 2D overlay → progressive reveal → instant reveal → Save/Copy/Share/Read Another/Close cleanly on desktop and mobile.
  - [ ] Opening a shared `/letters/{publicId}` URL in an incognito browser renders only that published letter and returns `404` for draft/archived letters.
  - [ ] `prefers-reduced-motion` skips envelope motion and displays full letter text cleanly without clipping.
  - [ ] Entering and exiting Letter House 5× leaks zero GPU resources and never loses player spawn position in plaza.

> **Milestone M1 Checkpoint:** Upon completing Phase 4, the Central Village, playable exploration, and centerpiece Letter House are verified end-to-end.

---

### Phase 5: Remaining Village Destinations

**Objective:** Implement the remaining six village destinations in priority order, each with real backend persistence (where applicable), moderation/privacy protections, authentic 3D atmosphere, and full resource disposal.

**Recommended Sub-Order (Emotional & Calendar Priority):**
1. **5A — New Year's Observatory:** Server-authoritative time sync (`GET /api/v1/celebrations/time`, `Asia/Manila` / UTC+8 targeting `2027-01-01T00:00:00+08:00`), client monotonic countdown ticking without trusting OS clock, fireworks particle showcase, New Year welcome moment, and moderated resolutions (`celebration_resolutions`).
2. **5B — The Cozy Cabin:** Warm cabin interior, animated fireplace shader/particles + warm dynamic hearth light, explicit opt-in ambient soundscape mixer (fire crackle, soft winter wind, gentle chime), sound controls, and calm `prefers-reduced-motion` state.
3. **5C — Mystery Gift Workshop:** Curated `gifts` schema & API (`POST /api/v1/gifts/draw`) with categories, availability windows, weight/duplicate avoidance, and festive 3D gift-box reveal animation + 2D keepsake card.
4. **5D — The Wishing Garden:** Anonymous wish submission (`POST /api/v1/wishes`), explicit `private` vs `public` selector, rate limiting, server-forced `moderation_status = 'pending'` for public wishes, one-time token for private wishes, and glowing-star 3D visualization rendering **only approved public wishes**.
5. **5E — Kindness Square:** Gratitude wall, appreciation notes, kindness chain (`parent_id`), pagination (`GET /api/v1/kindness`), spam/rate limiting, moderation gating, and visitor reporting (`POST /api/v1/reports`) with auto-flag threshold.
6. **5F — Memory Lane:** 2026 recap gallery, digital scrapbook, private/public time capsules (`unlock_at` enforced server-side), and hardened image upload pipeline (`MediaSanitizerService`: `finfo` magic-byte validation, `<= 5 MB`, no SVG, GD/Imagick re-encoding to strip EXIF/polyglots, non-executable `storage/app/private` storage, authorized streaming controller).

- **Dependencies / Prerequisites:**
  - Phase 4 complete; PHP `gd`/`imagick` enabled (`TD-03`) prior to Sub-phase 5F.
- **Affected Modules & Agent Ownership:**
  - `Backend Engineer`: Migrations, models, services, Policies, rate limiters, and Pest integration tests for `gifts`, `wishes`, `kindness_messages`, `content_reports`, `memories`, `media_assets`, `celebration_resolutions`.
  - `Environment Engineer` & `3D Engineer`: Scene modules for Observatory (fireworks), Cozy Cabin (fireplace + spatial audio), Gift Workshop (gift reveal), Wishing Garden (instanced glowing stars), Kindness Square (gratitude wall), Memory Lane (gallery frames), all using `ResourceTracker`.
  - `Experience Engineer`: Responsive, accessible 2D overlays, forms (with loading/empty/error/validation states), pagination, private-token copy/save warnings, and reporting modals.
- **Deliverables:**
  1. All 6 remaining destinations fully navigable from Christmas Village plaza and accessible via 2D fallback.
  2. Real Laravel + MySQL integration across every destination (zero hardcoded mock arrays).
  3. Server-verified `Asia/Manila` countdown immune to manipulated client OS clocks.
  4. Hardened upload pipeline verified against SVG, fake MIME extensions, oversized files, and EXIF GPS leakage.
  5. Updated `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, and `WORLD_DESIGN_SPECIFICATION.md`.
- **Risks & Mitigations:**
  - *Countdown clock thundering herd at midnight:* Fetch time offset once on entry (with random 60–120s jittered re-sync) and tick locally using `performance.now()`; cache config response.
  - *Private wish or time capsule accidentally exposed in public listings:* Enforce mandatory Eloquent scopes + Policy unit/feature tests asserting private and pending records never appear in any public endpoint.
  - *Upload security regression:* Run dedicated automated security tests uploading `.php`, `.svg`, renamed text files, and EXIF-tagged JPEGs to verify rejection or complete metadata stripping.
- **Acceptance Criteria:**
  - [ ] Changing client OS timezone/date does not alter the New Year's Observatory `Asia/Manila` countdown.
  - [ ] Cozy Cabin never plays fireplace/ambient sound until the visitor explicitly enables audio.
  - [ ] Submitting a public wish or kindness message stores it as `pending` and does **not** render publicly until approved; submitting a private wish/time capsule returns a one-time access token and returns `403`/`404` without it.
  - [ ] Time capsules with future `unlock_at` cannot be read early via API even with a valid private token.
  - [ ] Memory Lane rejects SVG/non-image/oversized files (`422`), strips EXIF from accepted photos, and stores files outside `public/`.
  - [ ] Every destination disposes 100% of owned GPU/audio resources on exit.

---

### Phase 6: Backend, CMS, and Administration

**Objective:** Deliver secure admin authentication, role-based access control, editorial content workflows, UGC moderation queues, world configuration management, privacy-preserving analytics, and immutable audit logging.

- **Dependencies / Prerequisites:**
  - Phases 4 & 5 database tables and domain services implemented; Decision `D-8` (Vue lazy-loaded `/admin/*` vs Filament) ratified.
- **Affected Modules & Agent Ownership:**
  - `Backend Engineer`: Laravel Sanctum SPA cookie auth + CSRF + Argon2id + login throttling, RBAC Policies (`super_admin`, `moderator`, `editor`), Admin API endpoints (`/api/v1/admin/*`), `AuditLogService`, scheduled retention/cleanup commands, privacy-preserving analytics aggregator.
  - `Experience Engineer`: Lazy-loaded `features/admin/` views (Login, Dashboard, Letters Editorial CMS with review workflow, Gifts CRUD, Unified Moderation Queue for Wishes/Kindness/Memories/Resolutions/Reports, World Settings editor, Audit Log viewer).
- **Deliverables:**
  1. Protected Admin CMS completely isolated from the public 3D bundle (zero admin JS downloaded by public visitors).
  2. Role enforcement matrix verified via automated tests:
     - `editor`: manage letters/gifts (`draft`/`in_review`), publish per policy, cannot view/alter admin accounts.
     - `moderator`: approve/reject wishes, kindness, memories, resolutions, and resolve reports.
     - `super_admin`: full access + world settings + audit logs + user management.
  3. Editorial checklist inside Letters CMS enforcing review of tone, inclusivity, grammar, and duplication prior to `published` transition.
  4. Immutable `audit_logs` recording actor, action, target `public_id`, before/after state, and timestamp for every admin mutation.
  5. Scheduled retention job pruning expired analytics, rejected UGC, and orphaned uploads.
- **Risks & Mitigations:**
  - *Admin credential stuffing or CSRF bypass:* Enforce strict login rate limit (5/min + lockout), Sanctum stateful CSRF cookies, `HttpOnly`/`Secure`/`SameSite=Lax`, and strong password rules.
  - *Unauthorized role escalation:* Deny-by-default Laravel Policies on every controller action; verify `401` (guest) and `403` (wrong role) for every admin endpoint in Pest feature tests.
- **Acceptance Criteria:**
  - [ ] Unauthenticated requests to any `/api/v1/admin/*` route return `401`; cross-role unauthorized requests return `403`.
  - [ ] Admin can create a letter in `draft` → review → `published`, and it immediately becomes eligible in `GET /api/v1/letters/random`.
  - [ ] Moderator approving a pending wish makes it appear in Wishing Garden; rejecting hides it permanently and logs an audit entry.
  - [ ] Resolving a reported kindness message hides it from public Kindness Square and records actor/reason in `audit_logs`.
  - [ ] Public visitors' initial network bundle contains zero admin CMS chunks.

---

### Phase 7: Optimization, Security, and QA

**Objective:** Validate performance budgets on real desktop and mobile hardware, eliminate memory leaks, close all critical/high security findings, verify WCAG accessibility, and run the complete regression test suite.

- **Dependencies / Prerequisites:**
  - Phases 1–6 feature-complete; representative desktop and mobile test devices available (or documented test matrix).
- **Affected Modules & Agent Ownership:**
  - `QA / Security Engineer`: OWASP security audit, upload/IDOR/XSS/CSRF/rate-limit verification, `npm audit` & `composer audit`, Playwright E2E regression suite, accessibility & responsive audit.
  - `3D Engineer` & `Environment Engineer`: GLB/Meshopt/Draco/KTX2 compression audit, draw-call/triangle profiling, LOD tuning, heap/VRAM leak profiling across 10× destination transitions, FPS profiling across Low/Medium/High presets.
  - `Backend Engineer`: SQL `EXPLAIN` query plan verification, N+1 audit (eager loading / strict mode `Model::preventLazyLoading()`), pagination bounds check, cache/rate-limit load test.
- **Deliverables:**
  1. Recorded profiling report (`PERFORMANCE_GUIDELINES.md` with measured desktop & mobile FPS, frame times, draw calls, load times, and memory curves — no unmeasured claims).
  2. Completed security verification report (`SECURITY_REQUIREMENTS.md` & OWASP checklist) with **zero unresolved Critical or High findings**.
  3. Passing automated suite: TypeScript strict check, ESLint, Pint, PHPStan, Vitest unit tests, Pest integration tests, Playwright E2E across desktop + mobile viewports.
  4. Verified WCAG AA contrast, keyboard-only navigation, screen-reader landmarks/labels, `prefers-reduced-motion`, and 2D WebGL fallback.
  5. Doc: `TESTING_STRATEGY.md`.
- **Risks & Mitigations:**
  - *Mobile Safari OOM or < 30 FPS under High/Medium settings:* Reduce texture max resolution (`512–1024px` KTX2 on mobile), disable real-time shadows on Low/mobile heuristic, tighten draw distance, and verify instancing.
  - *Flaky E2E WebGL tests in headless CI:* Run deterministic Playwright tests with SwiftShader/WebGL flags for 3D flows plus dedicated 2D-fallback E2E runs; never delete or weaken failing tests.
- **Acceptance Criteria (Phase 7 — Verified Dec 25, 2026):**
  - [x] Zero unresolved Critical or High security vulnerabilities (`npm audit --omit=dev`: `0` prod; `composer audit`: `0` advisories; full OWASP checklist in `SECURITY_REQUIREMENTS.md`).
  - [x] Measured desktop (`1440×900`) & mobile (`390×844`) performance telemetry recorded honestly with environment caveats in `PERFORMANCE_GUIDELINES.md`.
  - [x] 10 consecutive Plaza ↔ Letter House enter/exit cycles show flat GPU `renderer.info.memory` baseline (`Geo: 151, Tex: 44`) and `0` retained scene children in Vitest.
  - [x] All mandatory journeys from `references/testing.md` pass cleanly with zero uncaught console or server 500 errors (`TESTING_STRATEGY.md`).
  - [x] Laravel `Model::preventLazyLoading()` enabled outside production with zero N+1 violations (moderation queue batch-preloaded & verified `<= 6` queries).

---

### Phase 8: Production Deployment

**Objective:** Deploy HolidayVerse 2026 securely to the production VPS with HTTPS, reverse proxy, hardened storage, verified backups, monitoring, rollback procedures, and live post-deployment verification.

- **Dependencies / Prerequisites:**
  - Phase 7 release gate passed (zero Critical/High security issues, full QA sign-off).
  - Target Linux VPS, domain DNS, TLS certificate setup, and off-host backup destination provisioned.
- **Affected Modules & Agent Ownership:**
  - `Backend Engineer` & `Architect`: `infra/nginx/holidayverse.conf`, PHP-FPM & Supervisor queue worker config, production `.env` (secrets strictly server-side), MySQL 8.0 least-privilege user & migrations, backup/restore scripts, rollback runbook, `DEPLOYMENT_GUIDE.md`.
  - `QA / Security Engineer`: Post-deployment live verification across visitor exploration, Letters You Needed, public UGC moderation, admin login, security headers (`curl -I`), SSL grade, logs, and backup restore drill.
- **Deliverables:**
  1. Production HTTPS deployment via Nginx with TLS 1.3, Brotli/Gzip, proper `.glb`/`.ktx2`/`.wasm` MIME types, immutable asset caching, and full OWASP security headers (`CSP`, `HSTS`, `nosniff`, `DENY`).
  2. Hardened non-executable storage permissions (`storage/app/private`) and verified `php artisan migrate --force` execution.
  3. Automated encrypted daily MySQL + private media backups with **at least one verified test restore** completed prior to public announcement.
  4. Structured logs, `/api/v1/health` uptime monitoring, disk/memory alerts, and documented rollback procedure.
  5. Completed production `DEPLOYMENT_GUIDE.md` and release `CHANGELOG.md` entry.
- **Risks & Mitigations:**
  - *Broken WASM/GLB loading behind Nginx CSP or missing MIME types:* Explicitly configure `application/wasm`, `model/gltf-binary`, `image/ktx2`, and `script-src 'self' 'wasm-unsafe-eval'` in Nginx config and test live before public announcement.
  - *Untested backups failing during an incident:* Mandate a real restore drill into a staging/temp DB before marking Phase 8 complete.
- **Acceptance Criteria (Phase 8 — Local Deployment Package Verified Dec 25, 2026; Live VPS Cutover Pending Target Host):**
  - [x] Production Nginx TLS 1.3 + OWASP header snippet + `.wasm`/`.glb`/`.ktx2` MIME types + CSP `'wasm-unsafe-eval'` (`infra/nginx/holidayverse.conf`), PHP-FPM, Supervisor, cron, `.env.production.example`, and `trustProxies`/`json_daily` authored and verified (`config:cache`/`route:cache` pass).
  - [x] Atomic `deploy.sh`, `rollback.sh`, encrypted `backup.sh`, `restore-drill.sh`, and `smoke-check.sh` verified with `bash -n` (zero CRLF), and local MariaDB backup + isolated restore drill verified 100% row-count parity across all 10 core tables.
  - [x] Complete `DEPLOYMENT_GUIDE.md` runbook authored (all 17/17 `SKILL.md` required documents complete).
  - [ ] Execute live VPS cutover (`deploy.sh`, Certbot HTTPS, PHP `gd`, `smoke-check.sh`, physical device FPS check, and VPS off-host restore drill) once target VPS & domain DNS are provisioned.

---

## 3. Required Project Documentation Delivery Matrix

Tracking all 17 documents mandated by [holidayverse-engineering/SKILL.md](file:///d:/Coding%20Files/HolidayVerse/holidayverse-engineering/SKILL.md) plus this engagement's analysis reports:

| Required Document | Current Status (Dec 24, 2026) | Planned Delivery / Update Phase |
|---|---|---|
| `PROJECT_ANALYSIS.md` | **Created (This Review)** | Updated if scope changes |
| `SYSTEM_ARCHITECTURE.md` | **Created (Planned Target)** | Updated Phases 1, 4, 5, 8 (marking Implemented vs Planned) |
| `IMPLEMENTATION_ROADMAP.md` | **Created (This Review)** | Updated at each phase gate |
| `TECHNICAL_DEBT_REPORT.md` | **Created (This Review)** | Updated at Phase 1 & Phase 7 |
| `RISK_ASSESSMENT.md` | **Created (This Review)** | Updated at Phase 1, 4, 7, 8 |
| `README.md` (Root) | Missing | Phase 1 |
| `PRODUCT_REQUIREMENTS.md` | Missing | Phase 1 |
| `AGENT_COORDINATION.md` | Missing | Phase 1 |
| `CHANGELOG.md` | Missing | Phase 1 (continuous) |
| `WORLD_DESIGN_SPECIFICATION.md` | Missing | Phase 2 (updated Phase 5) |
| `3D_ENGINEERING_GUIDE.md` | Missing | Phase 2 |
| `PLAYER_CONTROLLER_SPEC.md` | Missing | Phase 3 |
| `INTERACTION_SYSTEM_SPEC.md` | Missing | Phase 3 |
| `LETTERS_ENGINE_SPEC.md` | Missing | Phase 4 |
| `DATABASE_DESIGN.md` | Missing | Phase 4 (completed Phase 5–6) |
| `API_SPECIFICATION.md` | Missing | Phase 4 (completed Phase 5–6) |
| `UI_UX_GUIDELINES.md` | Missing | Phase 4 |
| `SECURITY_REQUIREMENTS.md` | **Completed (Phase 7 OWASP Gate)** | Phase 6–7 |
| `PERFORMANCE_GUIDELINES.md` | **Completed (Phase 7 Real Telemetry)** | Phase 7 |
| `TESTING_STRATEGY.md` | **Completed (Phase 7 QA Matrix)** | Phase 7 |
| `DEPLOYMENT_GUIDE.md` | **Completed (Phase 8 Runbook & Infra)** | Phase 8 |
