# HolidayVerse 2026 — Technical Debt Report

**Document Type:** Technical Debt & Readiness Audit  
**Prepared By:** Lead Software Architect & Senior Engineering Analyst  
**Inspection Date:** December 24, 2026 (`Asia/Manila`, UTC+8)  
**Repository Root:** `d:\Coding Files\HolidayVerse`

---

## 1. Executive Summary

Because the HolidayVerse 2026 workspace currently contains **0% application source code**, there is **no legacy application code debt** (no tangled Three.js render loops, unmaintained Vue components, or insecure legacy SQL queries to untangle). This is a meaningful engineering advantage: every module can be architected cleanly from Day 1.

However, direct inspection uncovered **eight concrete pre-implementation technical debt items** across repository hygiene, skill configuration, workstation runtime parity, specification gaps, and content/asset readiness. Left unaddressed before Phase 1, these items will immediately induce integration friction, security gaps, and environment-specific bugs. Section 4 also documents **preventive architectural debt guardrails** to keep high-risk 3D/Vue/Laravel anti-patterns out of the codebase during implementation.

---

## 2. Active Technical Debt Register (Verified from Workspace)

| ID | Category | Severity | Verified Evidence | Engineering Impact | Recommended Remediation | Target Phase |
|---|---|---|---|---|---|---|
| **TD-01** | Tooling / Governance | **Resolved (Phase 1)** | Relocated `holidayverse-engineering/` to `.agents/skills/holidayverse-engineering/` in baseline commit. | Automated skill discovery now matches `README.md`. | Resolved in Phase 1. | Done |
| **TD-02** | Repository Hygiene | **Resolved (Phase 1)** | Initialized Git (`main`), added `.gitignore` (blocking `.env`, `node_modules`, `vendor`, `*.tsbuildinfo`) and `.gitattributes` (LF line endings). | Version control and secret hygiene baseline active. | Resolved in Phase 1. | Done |
| **TD-03** | Backend Runtime | **High (Open)** | `php -m` on `C:\xampp\php\php.exe` (PHP 8.5.13) confirms **`gd`**, **`imagick`**, **`intl`**, and **`redis`** remain **absent** (outside workspace `C:\xampp\php\php.ini` was not modified). | Blocks safe server-side image re-encoding & EXIF stripping for Phase 5F Memory Lane uploads. | User to enable `extension=gd` and `extension=intl` in `C:\xampp\php\php.ini` prior to Phase 5F and verify via `php -m`. | Before Phase 5F |
| **TD-04** | Runtime Stability & Parity | **Medium (Mitigated)** | Verified local **Node.js `v25.8.0`** (non-LTS; npm emits `EBADENGINE` warnings on `abbrev`/`nopt`), **PHP `8.5.13`** (Laravel 13.49 passes PHPUnit & Pint), and **MariaDB `10.11.19`** on `127.0.0.1:3306`. Pinned `typescript@^5.9.0` for `vue-tsc@3.4.4`. | Local dev works cleanly, though CI/production must stay on LTS runtimes (Node 22, PHP 8.4, MySQL 8.0). | `.github/workflows/ci.yml` targets Ubuntu + Node 22 + PHP 8.4; verify MySQL 8.0 parity in Phase 7–8. | Ongoing |
| **TD-05** | Dev-to-Prod Parity | **Medium (Mitigated)** | `docker`, `nginx`, and `redis-cli` absent locally on Windows; added `forceConsistentCasingInFileNames: true`, `.gitattributes` LF rules, Ubuntu CI workflow, and `infra/nginx/holidayverse.conf.example`. | Remaining gap is live Nginx/HTTPS/WASM CSP testing prior to launch. | Verify live Nginx config in Phase 7–8 staging/VPS. | Phase 7–8 |
| **TD-06** | Architecture / Contracts | **Resolved (Phase 1)** | Committed shared TypeScript + Zod contracts (`frontend/src/contracts/`), uniform Laravel `ApiResponse` envelope, and `/api/v1/health` + `/api/v1/world/config`. | Frontend and backend modules share verified typed boundaries. | Extend contracts cleanly per destination in Phases 4–6. | Done |
| **TD-07** | Content & 3D Asset Pipeline | **High** | Zero GLB/glTF 3D models, character rigs, textures, audio files, or curated *Letters You Needed* texts exist in the workspace. | Blocks real-world 3D testing, collision proxy authoring, FPS/VRAM profiling, and genuine verification of the centerpiece Letter House experience. | Establish an explicit asset manifest (`assets/manifest.json` with license, author, polycount, texture budget) and an editorial letter drafting/review sheet before Phase 2/4 coding. | Phase 1–2 |
| **TD-08** | Documentation Gap | **Medium** | 0 of the 17 required project documents listed in `SKILL.md` existed prior to this analysis (now `SYSTEM_ARCHITECTURE.md` is drafted; 16 remain planned). | Missing specifications for world coordinates, player tuning, DB schema, API docs, security runbooks, and agent ownership increase coordination drift. | Create each specification document right before its owning phase begins (tracked in [IMPLEMENTATION_ROADMAP.md](file:///d:/Coding%20Files/HolidayVerse/IMPLEMENTATION_ROADMAP.md)), always distinguishing *Implemented* from *Planned*. | Phases 1–8 |

---

## 3. Dependency & Integration Gaps

Because no `package.json` or `composer.json` exists yet, the entire approved dependency graph is currently absent:

1. **Frontend Runtime Missing:** Vue 3, TypeScript, Vite, Pinia, Vue Router, Three.js (`three` + `@types/three`), GSAP, Rapier 3D (`@dimforge/rapier3d-compat`), runtime API schema validator (`zod`).
2. **3D Compression Decoders Missing:** Self-hosted Draco (`draco_decoder.wasm`), Meshopt (`meshopt_decoder.js`), and KTX2/Basis Universal (`basis_transcoder.wasm`) decoders must be bundled locally in `frontend/public/decoders/` so the app never depends on third-party CDNs at runtime (critical for privacy, CSP, and offline/VPS reliability).
3. **Backend Runtime Missing:** Laravel framework, Laravel Sanctum (admin SPA auth + CSRF), image sanitization package (`intervention/image` backed by GD/Imagick), static analysis (`larastan`), formatter (`pint`), test runner (`pest`/`phpunit`).
4. **Operational Integrations Missing:** Structured JSON logging configuration, automated MySQL/storage backup scripts, health check endpoint (`/api/v1/health`), and optional abuse-mitigation challenge provider (e.g., Turnstile) if public traffic warrants it.

---

## 4. Preventive Technical Debt Guardrails (Anti-Patterns to Avoid During Implementation)

Because HolidayVerse 2026 combines real-time 3D WebGL, WASM physics, reactive Vue UI, and public UGC on Laravel, the following high-frequency debt traps must be prevented via code review (`holidayverse-engineering/templates/code-review.md`) and automated linting from Phase 1 onward:

| Anti-Pattern / Debt Trap | Why It Hurts HolidayVerse | Mandatory Architectural Guardrail |
|---|---|---|
| **Wrapping Three.js / Rapier objects in Vue `reactive()` or deep `ref()`** | Vue 3 Proxy traps intercept every matrix/vector read/write at 60 FPS, causing severe GC pressure, frame drops, and broken Three.js internals. | Store 3D engine instances in plain TypeScript classes or `shallowRef` / `markRaw`; push only throttled/event-driven immutable snapshots to Pinia for HUD display. |
| **Multiple `requestAnimationFrame` loops or per-component `WebGLRenderer`s** | Causes race conditions, double rendering, context loss (`Max active WebGL contexts`), and battery drain on mobile. | Enforce a single `WorldManager` owning one `WebGLRenderer` and one RAF loop with visibility pause and clamped `dt <= 0.05s`. |
| **Unowned GPU Resources (Missing `.dispose()`)** | Entering/exiting destinations leaks `BufferGeometry`, `Material`, `Texture`, and `WebGLRenderTarget` in VRAM, crashing mobile Safari/Chrome. | Route all scene allocations through `ResourceTracker` owned per scene; require automated disposal assertions during scene-unload tests. |
| **Using high-poly visual meshes as Rapier physics colliders** | Causes unstable tunneling, slow initialization, and poor frame times on mobile CPUs. | Maintain separate simplified collision proxies (boxes, capsules, convex hulls) authored explicitly per building/prop. |
| **Rendering long letter prose onto 3D textures/canvases** | Produces blurry text on mobile, breaks screen readers, breaks text copy/select, and fails WCAG accessibility. | Use 3D/GSAP for table focus and envelope animation, then hand off smoothly to a semantic, accessible 2D HTML/Vue typography overlay. |
| **Client-trusted moderation status, roles, or private visibility flags** | Allows trivial API tampering to publish unmoderated spam or read private wishes/time capsules. | Strip/ignore privileged fields in Laravel `FormRequest`s; enforce `moderation_status = 'pending'` and ownership/policy checks strictly on the server. |
| **Client-only clock for New Year's Observatory countdown** | Visitors with misconfigured OS clocks or non-Philippine timezones see wrong countdowns or premature fireworks. | Sync server epoch offset via `GET /api/v1/celebrations/time` (`Asia/Manila` / `2027-01-01T00:00:00+08:00`) and tick locally from monotonic `performance.now()`. |
| **Sequential integer IDs exposed in public URLs/APIs** | Enables trivial enumeration of private wishes, memories, time capsules, and total submission counts. | Use opaque ULIDs/UUIDs (`public_id`) on all externally visible resources and enforce Laravel Policies on every fetch. |
| **Direct raw keyboard listeners inside individual scenes** | Causes stuck keys on modal open/tab blur and breaks mobile virtual joystick parity. | All scenes consume normalized `PlayerInputState` exclusively from `InputManager` via `InteractionManager` / `PlayerController`. |
| **Hardcoding mock data as "finished" features** | Masks broken API contracts, missing validation, and failing persistence until late integration. | Per `SKILL.md`, mock data is never acceptable as Definition of Done; every feature must verify real Laravel + MySQL integration. |

---

## 5. Debt Resolution Priority Before Coding

1. **Immediate (Phase 1, Day 1):** Resolve `TD-01` (skill path), `TD-02` (Git + `.gitignore` + `.gitattributes`), `TD-03` (enable PHP `gd` & `intl`), and ratify `TD-06` (contracts in `SYSTEM_ARCHITECTURE.md`).
2. **Immediate (Phase 1, Week 1):** Validate `TD-04` (Composer/npm compatibility on PHP 8.5 & Node 25), establish `TD-05` Linux CI checks, and kick off `TD-07` (editorial letter corpus + licensed 3D asset manifest).
3. **Ongoing (Phases 1–8):** Burn down `TD-08` (required docs) incrementally alongside each phase and enforce Section 4 guardrails on every code review.
