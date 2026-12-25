# HolidayVerse 2026 — Testing Strategy & Phase 7 QA Report

**Document Type:** Comprehensive Verification Strategy & Executed QA Matrix  
**Last Verified:** December 25, 2026 (`Asia/Manila`, UTC+8)  
**Governing Standard:** [SKILL.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/SKILL.md) & [references/testing.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/references/testing.md)

---

## 1. Test Pyramid & Coverage Overview

| Layer | Framework / Tool | Scope Verified | Latest Verified Result (Dec 25, 2026) |
| :--- | :--- | :--- | :--- |
| **Static Types & Formatting** | `vue-tsc -b --noEmit`, ESLint 10, Laravel Pint | Strict TypeScript contracts, Vue templates, PSR-12 / Laravel style | **PASS** (0 errors) |
| **Frontend Unit & 3D Lifecycle** | Vitest (`4.1.12`) + `@vue/test-utils` + `happy-dom` | Contracts, Zod schemas, Rapier 3D WASM frame-rate-independent movement & bench sitting, InputManager rotated axes, InteractionManager hysteresis/lock, 8-state Letters FSM, 10× Plaza ↔ Letter House disposal, ResourceTracker (incl. `Sprite`), AudioManager, CountdownClock, QualityPresets, Custom UI controls (`HvSelect`, `HvRangeSlider`, `HvDateTimePicker`) | **PASS** (`18/18` files, `47/47` tests) |
| **Backend Feature, Security & RBAC** | PHPUnit (`12.5.50`) on Laravel `13.49.0` | Health & world config, Letters selection/exclusions/fallback/share, Observatory `Asia/Manila` clock, Mystery Gifts weighted draws, Wishes moderation gate & private token isolation, Kindness chains & distinct-reporter auto-hide, Memory Lane time-capsule server lock & upload rejection, Admin Sanctum auth/throttling, RBAC `401`/`403` matrix, editorial checklist, immutable audit log, retention pruning, OWASP headers/no-store, pagination bounds, SQLi safety, moderation queue N+1 bound | **PASS** (`30/30` tests, `253` assertions) |
| **Production Build & Asset Audit** | Vite (`8.4.6`) | Full production TypeScript compile, Rollup/Rolldown chunking, admin chunk isolation, favicon/PWA assets in `dist/` | **PASS** (`871ms`, all 7 brand files verified) |
| **Dependency Security Audits** | `composer audit`, `npm audit` | Known CVE/GHSA advisories & abandoned packages | **PASS** (`0` Critical, `0` High, `0` prod vulnerabilities) |
| **Live Browser E2E, A11y & 3D QA** | Live Chromium against `localhost:5173` + Laravel/MariaDB | Required visitor journeys, desktop (`1440×900`) & mobile (`390×844`) responsive checks, keyboard skip-link, 2D fallback, 10× destination transitions, `/admin` unauthenticated isolation, 0 console errors | **PASS** (see Section 2) |

---

## 2. Required Release Journeys (`references/testing.md`) — Verification Matrix

| Required Journey | Verification Method | Status | Evidence |
| :--- | :--- | :---: | :--- |
| **1. First visit → enter world → explore plaza** | Live browser (`1440×900`) + Vitest (`playerPhysics.spec.ts`) | **PASS** | HTTP `200`, 0 console errors, 0 `AdminShellView` chunks downloaded on `/`, Wax-Sealed Letter brand mark & `/favicon.svg` loaded (`200`), `< 2%` movement variance across 30/60/120 FPS |
| **2. Walk to Letter House → open envelope → read → save/copy/share → close** | Live browser E2E + PHPUnit (`LettersApiTest`) + Vitest (`letterStateMachine.spec.ts`, `letterHouseScene.spec.ts`) | **PASS** | Entered Letter House → opened real DB letter (*"You Are Easier to Appreciate Than You Realize"*, `Love and Appreciation`) → saved locally (`Saved`) → closed cleanly → returned to Central Plaza |
| **3. Submit a wish → moderation → public display only after approval** | Live browser E2E + PHPUnit (`Phase5DestinationsApiTest`, `AdminCmsAndRbacTest`) | **PASS** | Public wish returned HTTP `201` (`moderation_status: "pending"`), verified absent from `Glowing Wishes` until moderator approves in Admin CMS |
| **4. Submit gratitude → report content → moderator action** | PHPUnit (`Phase5DestinationsApiTest`, `AdminCmsAndRbacTest`, `Phase7SecurityHardeningTest`) | **PASS** | Single visitor duplicate report blocked from griefing (`already_reported: true`); 3 distinct reporters auto-return note to `pending`; moderator resolution hides content and writes immutable audit log |
| **5. Mobile movement, camera control & responsive layout** | Live browser (`390×844`) + Vitest (`inputManager.spec.ts`) | **PASS** | Zero horizontal overflow (`380px <= 390px`), virtual movement joystick, Look Pad, and Jump controls visible; auto-landscape rotated touch axes unit-tested |
| **6. Admin login → manage letter → publish → verify public result** | PHPUnit (`AdminCmsAndRbacTest`) + live browser `/admin` gate check | **PASS** | Full Sanctum login, draft creation, 4-point editorial checklist gate (`422` when incomplete), publish transition, immediate public availability in `/api/v1/letters/random`, and audit log verified in PHPUnit; live `/admin` renders protected sign-in with 0 data leak |
| **7. Accessible 2D Map Fallback & Keyboard Navigation** | Live browser (`1440×900`) | **PASS** | Tab #1 focuses visible `.hv-skip-link` (`y: 11.4px`, `height: 44px`); 2D map displays all 8 landmark pins and opens *Letters You Needed* cleanly with saved letters intact; `Return to 3D Village` restores WebGL cleanly |

---

## 3. Exact Regression Commands

Run all commands before every release tag or deployment:

```powershell
# Frontend quality gate (from frontend/)
npm run typecheck
npm run lint
npm run test:unit
npm run build
npm audit --omit=dev

# Backend quality gate (from backend/)
php vendor/bin/pint --test
php vendor/bin/phpunit
composer audit
```

---

## 4. Known Environment Limitations & Non-Blocking Notes

1. **Headless Webview FPS Cap:** Automated browser profiling runs in a composited headless webview that caps frame delivery near `23–24 FPS` regardless of scene complexity. Physical desktop GPU and real iOS/Android Safari/Chrome validation remain part of the Phase 8 go-live checklist ([PERFORMANCE_GUIDELINES.md](file:///d:/Coding%20Files/HolidayVerse/PERFORMANCE_GUIDELINES.md)).
2. **Local PHP `gd` Extension (`TD-03`):** Local XAMPP `C:\xampp\php\php.ini` does not currently have `extension=gd` enabled. `MediaSanitizerService` fails closed (`503 UPLOAD_SANITIZER_UNAVAILABLE`) and advertises `memory_uploads_enabled: false` until `gd` is enabled in production PHP-FPM (covered by Phase 8 VPS checklist).
3. **Dev-Only Moderate `npm audit` Advisory:** `@vue/test-utils@2.6.0` transitively pulls `js-beautify` → `minimatch`/`glob` (`5` moderate dev-only advisories; **0** production runtime vulnerabilities). Tracked in [SECURITY_REQUIREMENTS.md](file:///d:/Coding%20Files/HolidayVerse/SECURITY_REQUIREMENTS.md) for upstream `@vue/test-utils` upgrade.
4. **PHPStan / Larastan:** Not installed in local `composer.json` dev dependencies yet; `strict_types=1` and comprehensive PHPUnit + Pint coverage are enforced across all `app/` and `tests/` files.
