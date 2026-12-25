# Changelog

All notable changes to **HolidayVerse 2026** are documented in this file.

## [Unreleased] — Phase 8: Production Deployment Readiness & Operations Package (2026-12-25)

### Added
- Production reverse-proxy & runtime hardening: explicit loopback `trustProxies` in `backend/bootstrap/app.php`, daily 30-day rotated structured JSON logging channel (`json_daily`) in `backend/config/logging.php`, and complete secret-free `backend/.env.production.example`.
- Complete production infrastructure configs under `infra/`:
  - `infra/nginx/holidayverse.conf` + reusable `infra/nginx/snippets/security-headers.conf` (TLS 1.2/1.3, HSTS, CSP with `'wasm-unsafe-eval'`, `.wasm`/`.glb`/`.gltf`/`.ktx2` MIME types, Gzip, edge rate-limit backstop, `location = /index.php { internal; }`, `/storage/` & dotfile blocks).
  - `infra/php/holidayverse-fpm.ini` (OPcache tuned for atomic symlink releases, `expose_php=Off`, 6 MB upload cap), `infra/supervisor/holidayverse-worker.conf`, and `infra/cron/holidayverse-scheduler`.
- Verified Bash deployment & disaster-recovery automation under `infra/scripts/` (`bash -n` & LF verified): `deploy.sh` (atomic symlink swap with pre-deploy backup, extension check & auto-rollback trap), `rollback.sh`, `backup.sh` (atomic `mysqldump` + private media tarball + AES-256 encryption + `SHA256SUMS` + off-host sync), `restore-drill.sh`, and `smoke-check.sh`.
- Completed the final required project specification: `DEPLOYMENT_GUIDE.md` (all 17/17 `SKILL.md` documents complete), including verified local MariaDB backup & isolated restore-drill evidence (100% parity across all 10 core tables).

### Changed
- Added automated `npm audit --omit=dev --audit-level=high` and `composer audit` checks to `.github/workflows/ci.yml`.
- Updated `README.md`, `IMPLEMENTATION_ROADMAP.md`, `TECHNICAL_DEBT_REPORT.md`, and `RISK_ASSESSMENT.md` to reflect Phase 8 deployment package completion and remaining live VPS cutover checklist.

## [Unreleased] — Phase 7: Optimization, Security, and QA (2026-12-25)

### Added
- Backend security & performance regression suite (`Phase7SecurityHardeningTest.php`): OWASP headers + `no-store` cache enforcement, pagination caps, SQLi filter safety, PHP polyglot & >5MB upload rejection, mass-assignment rejection, and bounded query-count verification for the moderation queue (total backend suite: 30/30 tests, 253 assertions).
- Database composite index migration (`2026_12_25_000014_add_phase7_performance_indexes.php`) adding `memories_public_feed_idx` and `reports_open_created_idx` (eliminating `Using filesort` on open report triage verified via live MariaDB `EXPLAIN`).
- Keyboard accessibility skip-link (`.hv-skip-link` → `#village-world`) in `VillageShellView.vue` & `global.css`, plus WCAG 2.1 AA contrast upgrade on `--hv-ink-muted` (`#595959`, 6.48:1) and `--hv-ink-subtle` (`#666666`, 5.28:1) in `tokens.css`.
- Phase 7 documentation deliverables: `PERFORMANCE_GUIDELINES.md` (with real measured desktop/mobile telemetry & 10-cycle GPU disposal curves) and `TESTING_STRATEGY.md`, plus finalized OWASP release gate in `SECURITY_REQUIREMENTS.md`.

### Changed
- Eliminated N+1 queries in `AdminModerationController::queue()` via batched `whereIn('id', ...)` target preloading (`<= 6` queries even with 12+ open reports).
- Closed single-visitor duplicate-report griefing vector in `ReportController::store()` (idempotent dedupe per `(reportable_type, reportable_id, reporter_hash)` while preserving 3-distinct-reporter auto-hide).
- Hardened `SecurityHeadersMiddleware` with `X-Permitted-Cross-Domain-Policies: none`, `Cross-Origin-Resource-Policy: same-origin`, and strict `Cache-Control: no-store, no-cache, must-revalidate, private` on `/api/v1/admin/*`, `/api/v1/wishes/private/*`, and `/api/v1/memories/private/*`.
- Optimized 3D GPU memory & draw calls: lazy-allocated & disposed `EffectComposer`/`UnrealBloomPass` strictly on `High` preset + added viewport `IntersectionObserver` pause in `WorldManager.ts`; tracked `THREE.Sprite` materials/textures safely without disposing shared internal Sprite geometry in `ResourceTracker.ts`; batched 24 streetlamp halos into 1 `THREE.Points` draw call, shared gift-box `BoxGeometry`, and deduplicated signboard `CanvasTexture`s & additive `SpriteMaterial`s in `VillagePlazaScene.ts` (cutting `low` draw calls `339→301`, geometries `162→128`, textures `45→37`).
- Upgraded `letterHouseScene.spec.ts` to verify 10 consecutive Plaza ↔ Letter House disposal cycles and expanded `resourceTracker.spec.ts` for `Sprite` disposal (47/47 Vitest unit tests passing).
- Redesigned HolidayVerse brand logo and favicon/PWA suite (`HvBrandMark.vue`, `favicon.svg`, `favicon.ico`, PNG icons) to the Wax-Sealed Letter emblem.

## [Unreleased] — Phase 6: Backend, CMS, and Administration (2026-12-25)

### Added
- Laravel Sanctum (`v4.5.0`) SPA stateful cookie authentication + CSRF protection (`config/sanctum.php`, `$middleware->statefulApi()`), Argon2id password hashing (`config/hashing.php`), per-account/IP login rate limiting, and uniform `401`/`403` JSON exception rendering (`bootstrap/app.php`).
- RBAC schema & enforcement: `users` RBAC columns (`public_id`, `role`, `is_active`, `last_login_at`), `AdminRole` enum (`super_admin`, `moderator`, `editor`), `LetterPolicy`, `GiftPolicy`, deny-by-default Gates, `Model::preventLazyLoading()` outside production, and local `AdminUsersSeeder`.
- Immutable `audit_logs` table & `AuditLog` model (blocks updates/deletes via `LogicException`) with `AuditLogService`, plus privacy-preserving `analytics_events` daily aggregator (`AnalyticsService`).
- Protected `/api/v1/admin/*` endpoints: `AdminAuthController`, `AdminDashboardController`, `AdminLetterController` (enforcing mandatory 4-point editorial checklist before publishing), `AdminGiftController`, `AdminModerationController` (unified public UGC queue + report resolution strictly excluding private wishes/capsules), and `AdminSystemController` (world settings + read-only audit logs).
- Scheduled daily retention pruning command (`php artisan holidayverse:prune-retention`) registered in `routes/console.php`.
- Lazy-loaded Editorial Evergreen Vue Admin CMS (`frontend/src/features/admin/AdminShellView.vue`, `adminContracts.ts`, `adminService.ts`) with automatic Sanctum `X-XSRF-TOKEN` support in `apiClient.ts`, completely isolated from the public visitor bundle.
- Comprehensive PHPUnit RBAC, Editorial, Moderation, Audit, and Retention feature test suite (`AdminCmsAndRbacTest.php`, 25/25 passing).
- Created `SECURITY_REQUIREMENTS.md` and updated `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, and `README.md`.

## [Unreleased] — Visual, 3D Realism & UX Polish (2026-12-25)

### Added
- Animated studio-lit optical blown-glass 3D split-star hero sculpture (`HeroSculpture3D.vue` + smooth-min SDF `splitGlassStarGeometry.ts` + unit test).
- High-detail 3D Christmas Village visual upgrade (`proceduralTextures.ts`, twilight PMREM IBL, moon & aurora sky, bokeh snowfall, 6-tier fairy-lit tree, Victorian streetlamps with halos & snow light pools, lantern-bearing winter traveler avatar, and High-preset selective bloom).
- Lazy-loaded Editorial Evergreen 404 Not Found page (`NotFoundView.vue`).
- Custom Editorial Evergreen scrollbars (`global.css`), consolidated in-game `Settings` modal in `VillageWorldViewport.vue`, and friendly everyday visitor copy across all views.

## [Unreleased] — Phase 5: Remaining Village Destinations (2026-12-24)

### Added
- Backend migrations, models, services, and REST APIs for all 6 remaining destinations: `gifts`, `wishes`, `kindness_messages`, `content_reports`, `media_assets`, `memories`, and `celebration_resolutions`, plus `Phase5DestinationsSeeder` (12 curated gifts, approved wishes, kindness chains, 2026 memories, and resolutions).
- Privacy & safety services: `SubmitterHashService` (daily salted HMAC IP hash + HTML stripping), `PrivateAccessTokenService` (256-bit random token, SHA-256 storage, `hash_equals` verification), `MediaSanitizerService` (5 MB limit, magic-byte JPEG/PNG/WebP allowlist, GD EXIF-stripping re-encode, fail-closed `503` when PHP `gd` is unavailable), and `GiftSelectionService`.
- Isolated named rate-limit buckets on all public write/lookup endpoints and transactional abuse reporting (`POST /api/v1/reports`) that automatically returns reported items to `pending` moderation at `>= 3` reports.
- Six interactive, Editorial Evergreen destination overlays wired into both 3D proximity portals (`villageInteractables.ts`, `WorldManager.ts`, `VillageWorldViewport.vue`) and the accessible 2D map (`Fallback2DVillageView.vue`):
  - `ObservatoryOverlay.vue` + monotonic `countdownClock.ts` (`Asia/Manila` countdown, 72-spark instanced 3D fireworks burst in `VillagePlazaScene.ts`, 2027 resolutions).
  - `CozyCabinOverlay.vue` + multi-channel opt-in `AudioManager` mixer (fireplace crackle, pine wind, winter chimes).
  - `GiftWorkshopOverlay.vue` (category filter, weighted curated draws, duplicate avoidance).
  - `WishingGardenOverlay.vue` (glowing approved wishes, moderation-gated public submissions, one-time token private vault unlock, reporting).
  - `KindnessSquareOverlay.vue` (paginated gratitude wall, threaded kindness chain replies, reporting).
  - `MemoryLaneOverlay.vue` (2026 recap gallery, server-enforced time-locked capsules).
- Phase 5 automated tests: `Phase5DestinationsApiTest.php` (PHPUnit feature tests), `countdownClock.spec.ts`, and expanded `audioManager.spec.ts`.

### Changed
- Updated all 8 village destinations to `available` across `WorldConfigService`, `WorldSettingsSeeder`, and `villageTopology.ts`, while truthfully gating `features.memory_uploads_enabled` on `MediaSanitizerService::isSanitizerAvailable()`.
- Guarded `Escape` key handling (`InputManager.clearPauseQueue()` and `VillageWorldViewport.vue`) so closing any destination overlay never accidentally opens the pause menu.
- Updated `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`, `WORLD_DESIGN_SPECIFICATION.md`, and `README.md`.

## [Unreleased] — Phase 4: Letters You Needed (Centerpiece) (2026-12-24)

### Added
- Backend schema & curated editorial content: `letter_categories` and `letters` migrations (ULID `public_id`, editorial review & publish columns, composite eligibility index), `LetterStatus` enum, `LetterCategory` & `Letter` models, and `LettersSeeder` (all 8 required categories, 24 reviewed published letters).
- Server-authoritative selection & share API: `LetterSelectionService`, `RandomLetterRequest`, `PublishedLetterResource`, `LetterController` (`GET /api/v1/letters/categories`, `GET /api/v1/letters/random`, `GET /api/v1/letters/{publicId}`), and `LettersApiTest` feature suite.
- Frontend Letters engine: deterministic 8-state FSM (`letterStateMachine.ts`), Zod-validated `lettersService.ts`, and device-local favorites/history storage (`localSavedLetters.ts`).
- 3D Letter House interior (`LetterHouseScene.ts`): warm candlelit study, wooden letter desk, bookshelves, interior Rapier colliders, animated GSAP wax-seal & envelope unseal sequence, and seamless plaza ↔ Letter House scene transitions with deterministic GPU disposal.
- Accessible 2D reading overlay (`LetterReaderOverlay.vue`) with category picker, progressive paragraph reveal, instant full-letter button, Reduced Motion compliance, Save Locally, Copy, Share Link, Read Another, and Close (`Esc`), plus live public share route (`LetterShareView.vue`) and 2D fallback integration.
- Phase 4 unit tests (`letterStateMachine.spec.ts`, `localSavedLetters.spec.ts`, `letterHouseScene.spec.ts`) and specifications (`LETTERS_ENGINE_SPEC.md`, `DATABASE_DESIGN.md`, `API_SPECIFICATION.md`).

### Changed
- Updated `letter-house` destination status to `available` in `WorldConfigService` and `villageTopology.ts`.

## [Unreleased] — Phase 3: Player Controller and Interaction Engine (2026-12-24)

### Added
- Normalized input system (`InputManager.ts`) unifying desktop keyboard/mouse and mobile touch joystick/look controls with automatic focus-loss and lock zeroing.
- Rapier 3D physics wrapper (`PhysicsManager.ts`) running a fixed 60 Hz accumulator with simplified static building/perimeter colliders, kinematic capsule character controller, and camera obstruction raycasting.
- Stylized winter traveler (`CharacterAvatar.ts`) and frame-rate-independent `PlayerController.ts` with acceleration/deceleration, smooth facing rotation, jumping, and procedural idle/walk/run/interact animations.
- Collision-aware third-person `CameraManager.ts` with pitch clamping, wall anti-clipping pullback, and snapshotted GSAP focus/restore transitions.
- Unified `InteractionManager.ts` with enter/exit hysteresis, 250ms debouncing, single-active locking, `AbortController` (`Escape`) cancellation, and unconditional error recovery, wired across all 8 village landmarks and 4 plaza signposts (`villageInteractables.ts`).
- Exploration HUD overlays: `InteractionPromptHud.vue`, `MobileControlsOverlay.vue`, `DestinationInspectModal.vue`, and Pause/Controls modal in `VillageWorldViewport.vue`.
- Phase 3 unit & physics tests (`inputManager.spec.ts`, `playerPhysics.spec.ts`, `interactionManager.spec.ts`) and specifications (`PLAYER_CONTROLLER_SPEC.md`, `INTERACTION_SYSTEM_SPEC.md`).

### Changed
- Updated `christmas-village` destination status in `WorldConfigService` and `villageTopology.ts` to `available` (explorable third-person plaza live).

## [Unreleased] — Phase 2: 3D World and Environment (2026-12-24)

### Added
- Centralized Three.js engine core: `WorldManager.ts` (single `WebGLRenderer`, single clamped-delta RAF loop, visibility pause, WebGL context-loss recovery, 1 Hz telemetry), `SceneManager.ts`, `AssetManager.ts` (self-hosted Draco, Meshopt, KTX2), `ResourceTracker.ts`, and `qualityPresets.ts` (`Low` / `Medium` / `High`).
- Modular atmosphere & audio: `EnvironmentManager.ts` (deep pine-emerald twilight sky shader, starfield, exponential fog, key/hemi/plaza lights, preset-bounded instanced snowfall) and strictly opt-in `AudioManager.ts` (procedural winter breeze & gentle chimes, silent until enabled).
- Christmas Village central plaza (`VillagePlazaScene.ts`) and shared spatial topology (`villageTopology.ts`) featuring the central Christmas tree with rotating vermilion asterisk topper, all 8 destination landmark exteriors, radial paths, signposts, 72 instanced perimeter pines, 24 instanced lanterns, 56 instanced fence posts, and 12 simplified collision proxies for Phase 3 Rapier physics.
- Live 3D viewport (`VillageWorldViewport.vue`) with translucent deep-emerald HUD controls, live quality switching, telemetry overlay, and accessible 2D village map fallback (`Fallback2DVillageView.vue`).
- Phase 2 unit tests (`resourceTracker.spec.ts`, `qualityPresets.spec.ts`, `sceneManager.spec.ts`, `audioManager.spec.ts`, `villageTopology.spec.ts`) and required docs (`WORLD_DESIGN_SPECIFICATION.md`, `3D_ENGINEERING_GUIDE.md`).

### Changed
- Updated `christmas-village` destination status in `WorldConfigService` to `preview` (scenic 3D plaza live; third-person walking and interactions arrive in Phase 3).

## [Unreleased] — Phase 1: Foundation and Architecture (2026-12-24)

### Added
- Engineering analysis & architecture documentation: `PROJECT_ANALYSIS.md`, `SYSTEM_ARCHITECTURE.md`, `IMPLEMENTATION_ROADMAP.md`, `TECHNICAL_DEBT_REPORT.md`, `RISK_ASSESSMENT.md`, `README.md`, `PRODUCT_REQUIREMENTS.md`, `AGENT_COORDINATION.md`, `CHANGELOG.md`.
- Repository hygiene baseline: Git initialization (`main`), `.gitignore`, `.gitattributes` (LF line endings for Linux VPS parity).
- Frontend workspace (`frontend/`): Vue 3, TypeScript (strict), Vite, Pinia, Vue Router, Three.js, GSAP, `@dimforge/rapier3d-compat`, Zod, Lucide icons, Vitest, ESLint, Prettier.
- Shared TypeScript contracts (`frontend/src/contracts/`) covering destinations, world config, health, player input, interactables, letters FSM, and API envelopes.
- Warm Editorial Evergreen, Cream (`#F8F5F1`), Deep Pine (`#032817`), and Vermilion (`#FF4310`) design tokens (`frontend/src/styles/tokens.css`, `global.css`), typography (`Rethink Sans`, `DM Sans`, `Instrument Serif`), `UI_UX_GUIDELINES.md`, WebGL capability probe (`webglCapabilities.ts`), typed Zod-validated API client, Pinia `worldStore`, lazy-loaded `/admin` route boundary, and Phase 1 arrival shell (`VillageShellView.vue`).
- Backend workspace (`backend/`): Laravel API scaffold, MySQL 8.0 configuration, versioned `/api/v1/health` and `/api/v1/world/config` endpoints, uniform JSON API envelope, and automated feature tests.
- Production reverse-proxy template: `infra/nginx/holidayverse.conf.example`.

### Changed
- Relocated the HolidayVerse engineering skill package from `holidayverse-engineering/` to `.agents/skills/holidayverse-engineering/` (resolving `TD-01`).
