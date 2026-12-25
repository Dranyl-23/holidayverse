# HolidayVerse 2026 — Engineering Risk Assessment

**Document Type:** Comprehensive Technical, Security, Privacy, Performance & Schedule Risk Register  
**Prepared By:** Lead Software Architect & Senior Engineering Analyst  
**Inspection Date:** December 24, 2026 (`Asia/Manila`, UTC+8)  
**Governing Standard:** [holidayverse-engineering/references/security.md](file:///d:/Coding%20Files/HolidayVerse/holidayverse-engineering/references/security.md) & [SKILL.md](file:///d:/Coding%20Files/HolidayVerse/holidayverse-engineering/SKILL.md)

---

## 1. Risk Rating Framework

Risks are scored on **Likelihood** (`Low`, `Medium`, `High`) and **Impact** (`Low`, `Medium`, `High`, `Critical`), yielding an overall rating of **CRITICAL**, **HIGH**, **MEDIUM**, or **LOW**.

> **Mandatory Release Gate (per `references/security.md`):** No unresolved **Critical** or **High** security risk may be accepted for production release without explicit, documented risk sign-off from the project owner.

---

## 2. Master Risk Register

| ID | Category | Risk Description | Likelihood | Impact | Rating | Owner Role |
|---|---|---|---|---|---|---|
| **R-01** | Schedule & Scope | 0% application code on Dec 24, 2026 vs Jan 1, 2027 (`Asia/Manila`) New Year target | High | Critical | **CRITICAL** | Architect / Project Lead |
| **R-02** | Security / Privacy | Unmoderated UGC spam, XSS, or abusive content exposed in Wishing Garden / Kindness Square | High | Critical | **CRITICAL** | Backend Engineer |
| **R-03** | Security / Privacy | Broken access control / IDOR disclosing private wishes or locked Memory Lane time capsules | Medium | Critical | **CRITICAL** | Backend Engineer |
| **R-04** | Security / Media | Malicious file upload (SVG XSS, polyglot image, executable file) or EXIF GPS leak in Memory Lane — worsened by missing local PHP `gd`/`imagick` | High | Critical | **CRITICAL** | Backend Engineer |
| **R-05** | Security / Auth | Admin CMS compromise via weak credentials, CSRF bypass, missing RBAC policy, or brute force | Medium | Critical | **CRITICAL** | Backend Engineer |
| **R-06** | 3D Performance | Mobile WebGL OOM crashes, overheating, or `< 20 FPS` from unbudgeted GLBs, textures, shadows, or GPU disposal leaks | High | High | **HIGH** | 3D & Environment Engineers |
| **R-07** | Asset Pipeline | Missing 3D models, character rigs/animations, audio, and license compliance blocking Phase 2–5 | High | High | **HIGH** | Environment Engineer |
| **R-08** | 3D UX & Physics | Camera wall clipping, wall tunneling, mobile touch-vs-UI conflict, or stuck movement/camera lock after tab blur or API error | High | High | **HIGH** | 3D Engineer |
| **R-09** | Reliability / Time | New Year's Observatory countdown drift (untrusted client clock) or midnight traffic spike at `2027-01-01 00:00 +08:00` | Medium | High | **HIGH** | Backend & Experience Engineers |
| **R-10** | Environment Parity | Local Node v25.8.0 (non-LTS), PHP 8.5.13, missing `gd`/`intl`, Windows case-insensitive FS, and absent Nginx/Redis causing production failures | High | High | **HIGH** | Architect / Backend Engineer |
| **R-11** | Product / Editorial | Emotionally insensitive, unreviewed, or sparse *Letters You Needed* corpus harming visitor trust | Medium | High | **HIGH** | Experience Engineer / Editorial Lead |
| **R-12** | Accessibility | Visitors without WebGL, on assistive tech, or with motion sensitivity blocked from experiencing HolidayVerse | Medium | Medium | **MEDIUM** | Experience Engineer |
| **R-13** | Operations / Data | Unverified database migrations, missing off-host backups, or failed restores causing permanent loss of wishes/memories/letters | Medium | High | **HIGH** | Backend / Ops Engineer |
| **R-14** | CSP / WASM Runtime | Overly strict CSP or missing Nginx MIME types blocking Rapier/Draco/KTX2 `.wasm` or `.glb`/`.ktx2` asset delivery in production | Medium | High | **HIGH** | Architect / 3D Engineer |

---

## 3. Detailed Risk Analysis, Mitigations & Contingencies

### R-01: Schedule vs. Scope Mismatch (CRITICAL)
- **Evidence:** Direct repository audit on **December 24, 2026** verified 0% application source code, 0% 3D assets, and 0% letter corpus—leaving 7 calendar days until the January 1, 2027 (`Asia/Manila`) Observatory countdown.
- **Impact:** Attempting to rush all 8 destinations, bespoke 3D models, CMS, and security hardening in 7 days will cause security vulnerabilities, broken mobile 3D controls, or unverified features.
- **Mitigation:** Require immediate Decision `D-1` before Phase 1: either confirm a post-holiday / flexible target date (Track A: Full Phases 1–8) OR commit to a tightly scoped **Milestone M1 Soft Launch** (Central Village + complete *Letters You Needed* + live `Asia/Manila` Observatory countdown + minimal publishing + full security gate), honestly labeling remaining interiors as upcoming releases.
- **Contingency:** Never bypass Phase 7 security checks or mark incomplete interiors as finished to hit a calendar date.

### R-02: Public UGC Spam, Abuse & Stored XSS (CRITICAL)
- **Threat Surface:** Anonymous public submissions in Wishing Garden, Kindness Square, Memory Lane, and Observatory Resolutions.
- **Mitigation:**
  - Server-side `FormRequest` length/character validation; ignore all client-submitted `moderation_status` flags and force `'pending'` on creation for public UGC.
  - Multi-tier rate limiting (per-minute + per-hour using daily salted IP hash) plus honeypot field and optional Cloudflare Turnstile toggle under active attack.
  - Strictly forbid Vue `v-html` on any user-generated content; render plain text only with server-side tag stripping.
  - Reporting endpoint (`POST /api/v1/reports`) with automatic temporary hiding if report threshold is exceeded.
- **Contingency:** Provide a single `world_settings` kill switch (`submissions_enabled = false`) in Admin CMS to pause public submissions cleanly during a coordinated spam wave while keeping the 3D world and *Letters You Needed* 100% available.

### R-03: Private Wish & Time Capsule Data Disclosure / IDOR (CRITICAL)
- **Threat Surface:** Private wishes and private/future-locked Memory Lane time capsules containing personal reflections.
- **Mitigation:**
  - Never expose sequential integer IDs (`id`); use opaque 26-char ULIDs (`public_id`).
  - Enforce private access via cryptographically random 256-bit `X-Private-Token` stored exclusively as a SHA-256 hash (`hash_equals` constant-time check).
  - Enforce mandatory query scopes (`publicApproved()`) on all public listing endpoints and verify time-capsule `unlock_at <= now()` strictly on the server.
  - Write automated Pest security tests attempting cross-record reads, missing/wrong tokens, and early time-capsule fetches.

### R-04: Malicious Media Uploads & EXIF Privacy Leakage (CRITICAL)
- **Evidence:** Local PHP 8.5.13 (`C:\xampp\php\php.exe`) currently **lacks both `gd` and `imagick`** (`TD-03`), which are required for safe server-side image transcoding.
- **Threat Surface:** Memory Lane photo uploads could be abused to upload SVG XSS payloads, PHP webshells, oversized DoS payloads, or photos containing visitors' home GPS coordinates in EXIF metadata.
- **Mitigation:**
  - Enable `gd` (or `imagick`) in Phase 1 before writing upload code.
  - Enforce `5 MB` cap at Nginx and Laravel; inspect real MIME via `finfo` magic bytes (allowlist strictly JPEG, PNG, WebP — block SVG unconditionally).
  - Re-encode every uploaded image to clean WebP/JPEG via `intervention/image`, stripping all EXIF/ICC/polyglot data.
  - Store files strictly outside webroot (`storage/app/private`) with ULID filenames and stream through an authorized controller setting `X-Content-Type-Options: nosniff`.
- **Contingency:** If `gd`/`imagick` is unavailable in any environment, disable Memory Lane photo uploads via feature flag (`memory_uploads_enabled = false`) rather than accepting raw unsanitized files.

### R-05: Admin CMS Compromise & Privilege Escalation (CRITICAL)
- **Threat Surface:** Editorial & moderation admin panels controlling published letters, visible wishes, and world settings.
- **Mitigation:**
  - Laravel Sanctum SPA cookie auth (`HttpOnly`, `Secure`, `SameSite=Lax`, CSRF protection), Argon2id password hashing, strict login rate limiting (5/min + lockout).
  - Explicit deny-by-default RBAC Policies (`super_admin`, `moderator`, `editor`) verified by automated `401`/`403` tests on every `/api/v1/admin/*` route.
  - Immutable `audit_logs` on every admin write action; secrets strictly in server `.env` (never in repo or client bundle).

### R-06: Mobile WebGL Performance Degradation & Memory Crashes (HIGH)
- **Threat Surface:** iOS Safari and mid-range Android browsers enforce strict GPU VRAM and JS memory ceilings; Three.js scenes with unindexed textures, real-time shadows, or leaked resources rapidly crash tabs.
- **Mitigation:**
  - Single `WebGLRenderer`, capped DPR (`1.0 / 1.5 / 2.0`), `InstancedMesh` for repeated props/snow, Draco/Meshopt GLBs, KTX2 textures, baked static lighting, lazy-loaded destination interiors, and mandatory `ResourceTracker.disposeAll()` on every scene exit.
  - Strict separation of Three.js/Rapier objects from Vue `reactive()`.
  - Measure real desktop and mobile telemetry in Phase 7 before claiming targets met.
- **Contingency:** Auto-default mobile devices with low GPU tiers to `Low` preset (no real-time shadows, reduced snow, DPR 1.0) and offer one-tap switch to the 2D Village Fallback.

### R-07: 3D Asset Production & Licensing Bottleneck (HIGH)
- **Evidence:** Zero `.glb`/`.gltf` models, textures, character animations, or ambient audio files exist in the workspace.
- **Mitigation:** Ratify Decision `D-4` early. Start Phase 2 with clean modular/stylized architectural geometry + proxy colliders so engineering is never blocked, then swap in licensed/compressed GLB hero assets tracked in `assets/manifest.json` (with documented license & attribution verification).

### R-08: Physics Tunneling, Camera Clipping & Control Lockups (HIGH)
- **Threat Surface:** Variable frame rates, tab suspension, narrow doorways, mobile multi-touch gestures, and mid-animation API failures.
- **Mitigation:**
  - Rapier 3D fixed-step (`60 Hz`) accumulator with clamped `dt <= 0.05s` and simplified proxy colliders.
  - Rapier camera obstruction shapecast (`radius = 0.22m`) + clamped pitch `[-12°, +55°]`.
  - Input zeroing on `window.blur`, `visibilitychange`, and interaction locks; `try/finally` recovery restoring follow camera and unlocking movement on every error or `Escape` cancel.

### R-09: New Year's Observatory Clock Drift & Midnight Load Spike (HIGH)
- **Threat Surface:** Visitors worldwide or with inaccurate device clocks watching the countdown to `2027-01-01T00:00:00+08:00` (`Asia/Manila`), plus simultaneous traffic spike around midnight.
- **Mitigation:**
  - `GET /api/v1/celebrations/time` returns authoritative server UTC + `Asia/Manila` offset; client calculates `serverOffsetMs` adjusted by half-RTT and ticks locally from `performance.now()` (never polling every second).
  - Re-sync only at randomized 60–120s intervals to avoid synchronized thundering-herd requests; serve static assets via Nginx/CDN with long cache lifetimes; enable Redis caching in production if traffic warrants.

### R-10: Local-to-Production Runtime & Environment Drift (HIGH)
- **Evidence:** Verified local workstation runs Windows (case-insensitive FS), Node `v25.8.0` (non-LTS), PHP `8.5.13` (missing `gd`, `intl`), and lacks Docker, Nginx, and Redis.
- **Mitigation:**
  - Enforce TypeScript `forceConsistentCasingInFileNames: true` and ESLint import-case rules.
  - Run CI on Ubuntu Linux matching VPS filesystem semantics.
  - Verify all Composer/npm dependencies under both local runtimes and target production LTS runtimes (PHP 8.3/8.4/8.5 & Node 22/24 LTS) during Phase 1.

### R-11: Editorial Sensitivity & Content Quality in *Letters You Needed* (HIGH)
- **Threat Surface:** Categories like *For the Tired*, *For the Lonely*, and *For the Overthinkers* touch real human vulnerability; careless, clichéd, or unreviewed pseudo-clinical advice could cause harm.
- **Mitigation:**
  - Strictly forbid runtime AI generation of emotional/psychological claims (per `SKILL.md`).
  - Enforce an editorial review state (`draft → in_review → published`) with a review checklist (warmth, sincerity, inclusivity, non-clinical tone, grammar, uniqueness).
  - Include a warm, non-intrusive disclaimer/support note where appropriate without making clinical claims.

### R-12: Accessibility & WebGL Unavailability Exclusion (MEDIUM)
- **Mitigation:** Deliver a real, keyboard-navigable, WCAG AA compliant 2D fallback village map sharing the exact same backend APIs; respect `prefers-reduced-motion`; keep all audio strictly opt-in; provide readable 2D HTML overlays for all long text and forms.

### R-13: Operational Data Loss & Unrecoverable Deployments (HIGH)
- **Mitigation:** Pre-deploy DB snapshots before running `php artisan migrate --force`; daily encrypted automated MySQL + `storage/app/private` off-host backups; mandatory tested restore drill before public launch; release-symlink rollback script verified in `DEPLOYMENT_GUIDE.md`.

### R-14: Production CSP / MIME Misconfiguration Breaking WASM & 3D Assets (HIGH)
- **Threat Surface:** Rapier 3D, Draco, and KTX2 transcoders execute WebAssembly (`.wasm`), and Three.js loads `.glb` and `.ktx2` binaries; misconfigured Nginx headers or CSP break world startup only in production.
- **Mitigation:** Version-control `infra/nginx/holidayverse.conf` with explicit MIME mappings (`application/wasm`, `model/gltf-binary`, `image/ktx2`), self-hosted decoders under `/decoders/`, and CSP `script-src 'self' 'wasm-unsafe-eval'`; verify against a real Nginx instance before go-live.

---

## 4. Pre-Release Security & Quality Sign-Off Checklist (Phase 7 Updated — Dec 25, 2026)

Before HolidayVerse 2026 transitions to public production:
- [x] **Critical** & **High** application security controls (`R-02`, `R-03`, `R-04` fail-closed, `R-05`) verified via 30/30 PHPUnit automated security/RBAC/N+1 tests + manual OWASP review ([SECURITY_REQUIREMENTS.md](file:///d:/Coding%20Files/HolidayVerse/SECURITY_REQUIREMENTS.md)).
- [x] `npm audit --omit=dev` (`0` prod vulnerabilities; `0` Critical/High) and `composer audit` (`0` advisories) verified.
- [x] Real desktop (`1440×900`) & mobile (`390×844`) draw-call, triangle, texture, and 10-cycle GPU disposal telemetry recorded in [PERFORMANCE_GUIDELINES.md](file:///d:/Coding%20Files/HolidayVerse/PERFORMANCE_GUIDELINES.md) *(physical GPU & iOS/Android FPS verification queued for Phase 8 go-live)*.
- [x] Curated *Letters You Needed* corpus seeded and editorially reviewed across all 8 categories (`R-11`).
- [x] Production Nginx TLS 1.3 / CSP (`wasm-unsafe-eval`) / `.wasm`/`.glb`/`.ktx2` MIME config, atomic `deploy.sh`/`rollback.sh`, encrypted `backup.sh`/`restore-drill.sh`, `smoke-check.sh`, and `DEPLOYMENT_GUIDE.md` authored & syntax-verified (`bash -n`), with local MariaDB backup/restore parity drill PASSED across all 10 core tables (`R-13`, `R-14`).
- [ ] Live VPS cutover execution (domain DNS, Certbot HTTPS, production PHP `gd` enablement for `TD-03`, `smoke-check.sh`, physical desktop/mobile GPU FPS check, and VPS off-host restore drill) — ready to run once target VPS is provisioned.
- [ ] Launch date and release scope (`R-01`) formally signed off by project owner.
