# Changelog

All notable changes to **HolidayVerse 2026** are documented in this file.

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
