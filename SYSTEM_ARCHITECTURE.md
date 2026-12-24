# HolidayVerse 2026 — System Architecture Specification

**Document Type:** Target Production Architecture & Technical Design  
**Status:** `[PLANNED — AWAITING APPROVAL]` (0% Implemented as of December 24, 2026)  
**Approved Stack:** Vue 3, TypeScript, Vite, Pinia, Vue Router, Three.js, GSAP, Rapier 3D | Laravel, PHP, MySQL 8.0, REST API (Optional Redis) | Nginx, HTTPS, VPS  
**Governing Standard:** [holidayverse-engineering/SKILL.md](file:///d:/Coding%20Files/HolidayVerse/holidayverse-engineering/SKILL.md)

> **Status Distinction Notice:** Every subsystem, schema, interface, and route described in this document represents the **planned target architecture** for HolidayVerse 2026. None of these modules exist in source code yet (verified in [PROJECT_ANALYSIS.md](file:///d:/Coding%20Files/HolidayVerse/PROJECT_ANALYSIS.md)).

---

## 1. High-Level System Architecture

HolidayVerse 2026 is architected as a **decoupled 3D-first Single Page Application (SPA)** backed by a **stateless/session-capable Laravel REST API and MySQL 8.0 database**, fronted by **Nginx** over HTTPS.

```mermaid
flowchart TB
    subgraph Client["Visitor & Admin Browser (Desktop / Mobile)"]
        VueUI["Vue 3 + Pinia + Vue Router\n(Overlays, HUD, Letters 2D UI, Admin CMS, 2D Fallback)"]
        WorldEngine["Three.js World Engine\n(WorldManager, SceneManager, Camera, Env, Audio)"]
        Physics["Rapier 3D WASM\n(Fixed-Step Physics & Colliders)"]
        GSAP["GSAP Timeline Engine\n(Camera Transitions, Envelope & UI Motion)"]
        Storage["Browser LocalStorage\n(Quality Settings, Audio Mute, Local Saved Letters)"]

        VueUI <-->|"Typed Event Bus & Immutable Snapshots\n(NO Vue reactive() on 3D Objects)"| WorldEngine
        WorldEngine <--> Physics
        WorldEngine <--> GSAP
        VueUI <--> Storage
    end

    subgraph Edge["Nginx Reverse Proxy (HTTPS / TLS 1.3)"]
        Static["Static SPA + Compressed Assets\n(.glb, .ktx2, .wasm, audio, hashed JS/CSS)"]
        ApiProxy["/api/v1/* & /sanctum/* Proxy\n(Rate Limits, Security Headers, Upload Size Caps)"]
    end

    subgraph Backend["Laravel Application Server (PHP-FPM + Supervisor Worker)"]
        Routes["API v1 Controllers & FormRequests\n(Strict Validation & API Resources)"]
        Services["Domain Services\n(Letters, Gifts, Wishes, Kindness, Memories, Celebrations, Moderation)"]
        Auth["Sanctum SPA Auth + RBAC Policies\n(super_admin, moderator, editor)"]
        Jobs["Async Queue Workers\n(Image Sanitization, Audit, Cleanup)"]
    end

    subgraph Data["Persistence & Storage"]
        MySQL[("MySQL 8.0\n(UTF8MB4, Indexed Relational Data)")]
        PrivateFS["Non-Executable Storage\n(storage/app/private — Memory Lane Uploads)"]
        Redis[("Redis (Optional Prod)\n(Rate Limit, Cache, Queues)")]
    end

    Client -->|"HTTPS (HTTP/2)"| Static
    VueUI -->|"JSON REST + Zod Validation"| ApiProxy
    ApiProxy --> Routes
    Routes --> Auth
    Routes --> Services
    Services --> MySQL
    Services --> PrivateFS
    Services --> Jobs
    Services -.->|"Production Only"| Redis
    Jobs -.-> Redis
```

### 1.1 Runtime Responsibility Boundaries

| Layer | Owns | Explicitly Does NOT Own |
|---|---|---|
| **Vue 3 + Pinia + Router** | App bootstrap, routing, HUD prompts, Letters 2D reader overlay, destination modals, accessibility, mobile joystick UI, settings, Admin CMS, 2D WebGL-fallback mode | 3D scene graph, render loop, per-frame transforms, physics stepping |
| **Three.js World Layer** | Single `WebGLRenderer`, single RAF loop, scene graph, camera rigs, asset loading/disposal, lighting, snow, ambient audio, character animation mixers | Business rules, moderation status, API persistence, long-form letter typography |
| **Rapier 3D (`@dimforge/rapier3d-compat`)** | Deterministic fixed-timestep collision detection, kinematic character movement, stairs/slopes, static world colliders, camera raycast/shapecast | Visual rendering or DOM state |
| **GSAP** | Camera transition interpolation, envelope unseal motion, subtle cohesive UI transitions (always respecting `prefers-reduced-motion`) | Continuous physics or movement loops |
| **Laravel + PHP** | Durable content, editorial workflows, random letter eligibility, public submission validation, moderation gating, RBAC, rate limits, authoritative Philippine time, secure media storage, audit logs | 3D rendering or client-only state |
| **MySQL 8.0** | Authoritative persistence, foreign keys, indexes, transactions, audit trails | Raw uploaded media binaries |
| **Browser `localStorage`** | Non-sensitive visitor preferences (graphics preset, audio opt-in/volume, reduced motion override), recently read letter public IDs, and clearly labeled device-local favorite letters | Cross-device sync, authentication secrets, private server records |

---

## 2. Repository Structure & Module Boundaries

### 2.1 Recommended Monorepo Layout

To cleanly separate 3D SPA build pipelines, strict TypeScript checks, Laravel PHP tooling, Nginx deployment configs, and multi-agent file ownership without violating the approved stack:

```text
HolidayVerse/
├── .agents/skills/holidayverse-engineering/   # Relocated skill package (after approval)
├── frontend/                                  # Vue 3 + TypeScript + Vite + Three.js + Rapier
│   ├── public/
│   │   ├── decoders/                          # Self-hosted Draco, Meshopt, KTX2/Basis WASM
│   │   └── assets/                            # Runtime compressed .glb, .ktx2, .ogg/.mp3 + manifest.json
│   ├── src/
│   │   ├── app/                               # Bootstrap, router/, stores/
│   │   ├── contracts/                         # Shared TS interfaces & Zod API response schemas
│   │   ├── world/
│   │   │   ├── core/                          # WorldManager, SceneManager, CameraManager, AssetManager, ResourceTracker
│   │   │   ├── player/                        # PlayerController, CharacterAnimator
│   │   │   ├── physics/                       # PhysicsManager (Rapier 3D wrapper & collider builders)
│   │   │   ├── interaction/                   # InteractionManager, Interactable registry
│   │   │   ├── environment/                   # EnvironmentManager (lighting, sky, fog, snow, AudioManager)
│   │   │   ├── scenes/                        # VillagePlazaScene, LetterHouseScene, + 6 destination scenes
│   │   │   └── controls/                      # InputManager, DesktopInput, MobileInput
│   │   ├── features/
│   │   │   ├── letters/                       # LetterStateMachine, overlay, actions, share view
│   │   │   ├── gifts/                         # Mystery Gift Workshop UI & logic
│   │   │   ├── wishes/                        # Wishing Garden UI, submission, star list
│   │   │   ├── kindness/                      # Kindness Square gratitude wall, chain, report UI
│   │   │   ├── cabin/                         # Cozy Cabin ambience & audio controls
│   │   │   ├── memories/                      # Memory Lane recap, scrapbook, time capsule
│   │   │   ├── celebrations/                  # New Year's Observatory countdown & resolutions
│   │   │   ├── fallback2d/                    # Accessible 2D village map fallback when WebGL unavailable
│   │   │   └── admin/                         # Lazy-loaded Admin CMS & moderation routes
│   │   ├── components/                        # Shared accessible UI primitives (modals, focus traps, toasts)
│   │   ├── services/                          # Typed HTTP client & per-domain API adapters
│   │   └── styles/                            # Warm-festive design tokens, typography, reduced-motion CSS
│   └── tests/                                 # Vitest unit tests & Playwright E2E tests
├── backend/                                   # Laravel REST API + MySQL migrations + Policies
│   ├── app/
│   │   ├── Enums/                             # LetterStatus, ModerationStatus, Visibility, AdminRole
│   │   ├── Http/
│   │   │   ├── Controllers/Api/V1/            # Public & Admin thin REST controllers
│   │   │   ├── Middleware/                    # SecurityHeaders, AnonymousSession, Role checks
│   │   │   ├── Requests/                      # Strict FormRequest validators per endpoint
│   │   │   └── Resources/                     # Versioned JSON API Resources (never exposing internal IDs)
│   │   ├── Models/                            # Eloquent models with ULIDs, casts, scopes
│   │   ├── Policies/                          # RBAC & private-record authorization policies
│   │   ├── Services/                          # LetterSelectionService, ModerationService, MediaSanitizerService, TimeService
│   │   ├── Actions/                           # Single-purpose transactional domain actions
│   │   └── Jobs/                              # Queued media processing & retention cleanup
│   ├── database/
│   │   ├── migrations/
│   │   ├── factories/
│   │   └── seeders/                           # Curated 8-category Letter seeder, WorldSettings seeder
│   ├── routes/api.php
│   └── tests/                                 # Pest/PHPUnit unit & feature/integration tests
├── infra/                                     # Versioned Nginx configs, deploy & backup scripts
├── docs/                                      # Detailed subsystem specs (tracked in Roadmap)
└── *.md                                       # Root project reports & required specifications
```

### 2.2 Critical Boundary Rule: Vue Reactivity vs. 3D Loop

- **Hard Rule:** No `THREE.Scene`, `THREE.Object3D`, `THREE.WebGLRenderer`, `THREE.AnimationMixer`, or `RAPIER.World` object may ever be stored inside Vue `reactive()` or deep `ref()`.
- **Bridge Pattern:** `WorldManager` communicates with Vue via a strongly typed `WorldEventBus` and `shallowRef` / immutable state snapshots pushed into Pinia (`useWorldStore`, `useInteractionStore`, `useLettersStore`) **only on state transitions** (e.g., active prompt changed, scene loaded, FPS telemetry sampled at 1 Hz, destination entered)—never at 60 Hz per-frame transforms.

### 2.3 Core Shared TypeScript Contracts (`frontend/src/contracts/`)

```ts
export type DestinationId =
  | 'christmas-village'
  | 'letter-house'
  | 'gift-workshop'
  | 'wishing-garden'
  | 'kindness-square'
  | 'cozy-cabin'
  | 'memory-lane'
  | 'new-years-observatory';

export type QualityPreset = 'low' | 'medium' | 'high';

export interface PlayerInputState {
  moveX: number;           // Normalized [-1, 1]
  moveY: number;           // Normalized [-1, 1]
  lookX: number;           // Frame delta yaw radians
  lookY: number;           // Frame delta pitch radians
  sprintHeld: boolean;
  jumpPressed: boolean;    // Edge-triggered, cleared each physics step
  interactPressed: boolean;// Edge-triggered, debounced
  pausePressed: boolean;   // Edge-triggered
}

export interface InteractableContract {
  readonly id: string;
  readonly type: 'destination-portal' | 'letter-table' | 'gift-box' | 'wishing-well' | 'kindness-board' | 'fireplace' | 'memory-pedestal' | 'observatory-deck' | 'signpost';
  readonly position: { x: number; y: number; z: number };
  readonly enterRadius: number;
  readonly exitRadius: number;   // Always > enterRadius for hysteresis
  readonly priority: number;
  readonly promptLabel: string;
  readonly actionHint: string;   // e.g., "Read a Letter"
  isAvailable(): boolean;
  onActivate(ctx: InteractionContext): Promise<void>;
  onCancel?(): void;
  onCleanup?(): void;
}

export interface SceneLifecycle {
  readonly id: DestinationId;
  preload(assets: AssetManager, onProgress?: (pct: number) => void): Promise<void>;
  mount(ctx: WorldContext): Promise<void>;
  enter(spawnPoint?: string): Promise<void>;
  update(dt: number, elapsed: number): void;
  exit(): Promise<void>;
  dispose(): void;
}

export interface ApiEnvelope<T> {
  data: T;
  meta?: {
    timestamp_utc: string;
    pagination?: { current_page: number; per_page: number; total: number; last_page: number };
  };
  error?: {
    code: string;
    message: string;
    details?: Record<string, string[]>;
  };
}
```

---

## 3. 3D World Architecture

### 3.1 Centralized Shared Systems (`frontend/src/world/core/`)

All scenes share nine single-owner managers instantiated once by `WorldManager`:

1. **`WorldManager`:** Owns the single `THREE.WebGLRenderer` (ACES Filmic tone mapping, `SRGBColorSpace`, capped `devicePixelRatio`), single `requestAnimationFrame` loop, resize handler (`ResizeObserver`), `document.visibilitychange` / WebGL context-loss (`webglcontextlost` / `webglcontextrestored`) recovery, and Graphics Quality Preset application.
2. **`SceneManager`:** Orchestrates active scene lifecycle (`preload → mount → enter → update → exit → dispose`), transition overlays, spawn-point resolution, and strict guarantee that old scene GPU resources are disposed before entering heavy interiors.
3. **`CameraManager`:** Manages the single `THREE.PerspectiveCamera` across modes (`FOLLOW`, `TRANSITION`, `FOCUS`, `CINEMATIC`), collision-aware follow arm, pitch/distance clamps, and snapshot-and-restore on interaction exit.
4. **`AssetManager`:** Wraps `GLTFLoader` (with self-hosted `DRACOLoader`, `MeshoptDecoder`, and `KTX2Loader`), caches shared geometries/materials, deduplicates concurrent fetches, tracks loading progress, and surfaces recoverable load errors.
5. **`ResourceTracker`:** Per-scene ownership registry tracking every created/cloned `BufferGeometry`, `Material`, `Texture`, `WebGLRenderTarget`, `AudioNode`, and DOM event listener; `tracker.disposeAll()` runs deterministically on scene `dispose()`.
6. **`PhysicsManager`:** Wraps Rapier 3D WASM world, fixed-step accumulator, collider registration/removal tied to scene lifecycle, and raycast/shapecast queries for camera collision and grounding.
7. **`PlayerController`:** Translates normalized `PlayerInputState` into kinematic character movement, smooth facing rotation, animation state transitions (`idle`, `walk`, `run`, `interact`), and control lock/unlock handling.
8. **`InteractionManager`:** Evaluates registered `InteractableContract` objects against player position/facing, enforces hysteresis and single-action locks, emits prompt state to Vue HUD, and guarantees recovery on cancel or error.
9. **`EnvironmentManager` & `AudioManager`:**
   - `EnvironmentManager` owns sky dome, warm-magical Christmas lighting rig (hemisphere + key directional light with preset-scaled shadow map + baked lightmaps for static structures), exponential distance fog, bounded instanced snow particle system, and twinkling village garlands.
   - `AudioManager` wraps Web Audio API with **strict opt-in audio** (never autoplays before explicit user interaction or toggle), master/ambient/SFX volume controls, spatial ambience fade per destination, and mute on tab hide.

### 3.2 Deterministic Single Render Loop Order

Every animation frame in `WorldManager` executes in strict order:
1. Check `isPaused || document.hidden || isContextLost` → skip simulation & render (or throttle) to save battery/CPU.
2. Compute clamped delta time: `const dt = Math.min(rawDt, 0.05)` (prevents tunneling or explosions after tab sleep).
3. `InputManager.sampleFrame()` (poll desktop/mobile state, consume edge triggers).
4. **Fixed Physics Step Accumulator** (`FIXED_DT = 1 / 60`, max 3 substeps per frame):
   - `PlayerController.fixedUpdate(FIXED_DT, input)` → computes desired displacement via `Rapier.KinematicCharacterController` → steps `PhysicsManager.step()`.
5. `PlayerController.syncVisuals(dt)` (interpolate visual mesh to physics transform, advance `THREE.AnimationMixer`).
6. `CameraManager.update(dt, playerTransform, input)` (orbit smoothing + Rapier camera obstruction shapecast).
7. `InteractionManager.update(playerTransform, camera)` (nearest eligible interactable + hysteresis check + handle `interactPressed`).
8. `EnvironmentManager.update(dt)` & `SceneManager.updateActiveScene(dt, elapsed)` (snow drift, fireplace flicker, fireworks, ambient animations).
9. `renderer.render(activeScene, camera)` + optional 1 Hz telemetry sample (FPS, draw calls, triangles, geometries/textures count via `renderer.info`).

### 3.3 WebGL Unavailability & Context-Loss Fallback

Before instantiating `WebGLRenderer`, a capability probe checks WebGL2/WebGL1 availability and hardware acceleration:
- If WebGL is unavailable or context cannot be restored, the app seamlessly mounts `Fallback2DVillageView`—an illustrated, warm, keyboard- and screen-reader-accessible interactive village map providing direct access to *Letters You Needed* and all seven other destinations over the exact same Laravel REST APIs.

---

## 4. Player Movement, Physics & Camera Architecture

### 4.1 Normalized Input Abstraction (`world/controls/`)

- **Desktop (`DesktopInput`):**
  - `W/A/S/D` and Arrow keys → `moveX`, `moveY` (camera-relative horizontal basis).
  - `Shift` → `sprintHeld`.
  - Mouse drag (or opt-in pointer lock while exploring, cleanly released on `Esc` or overlay open) → `lookX`, `lookY`.
  - `E` → `interactPressed`; `Space` → `jumpPressed` (if enabled); `Escape` → `pausePressed` / cancel active overlay.
- **Mobile (`MobileInput`):**
  - Left thumb zone: responsive virtual analog joystick (`pointerId`-tracked so multi-touch works cleanly) → continuous `moveX`, `moveY`.
  - Right thumb zone: touch-drag camera look (`lookX`, `lookY`), explicitly ignoring touches originating on HUD buttons/modals (`touch-action: none` scoped only to the canvas touch pad).
  - Contextual floating **Interact** button (`>= 48×48px`) shown only when an interactable is in range, plus accessible pause/settings button.
- **Focus-Loss & Lock Protection:**
  - Listeners on `window.blur`, `document.visibilitychange`, and `InteractionManager.onLockChanged` immediately zero all held movement keys and active touch pointers so the character can **never** get stuck running.

### 4.2 Physics & Character Kinematics (`world/physics/` & `world/player/`)

- **Engine:** `@dimforge/rapier3d-compat` (single async `RAPIER.init()` during world bootstrap; avoids custom Vite WASM plugin fragility).
- **Character Body:** Kinematic position-based rigid body with Capsule collider (`radius = 0.35m`, `halfHeight = 0.55m`, total height `1.8m`) driven by Rapier's `KinematicCharacterController`:
  - `enableAutostep(maxHeight = 0.35m, minWidth = 0.25m, includeDynamic = false)` for smooth village steps/curbs.
  - `setMaxSlopeClimbAngle(42°)` and `setMinSlopeSlideAngle(48°)`.
  - `enableSnapToGround(0.3m)` to prevent bouncing down paths.
  - Gravity acceleration (`-18 m/s²`) with grounded state verification.
- **Locomotion Tuning:** Walk speed `3.6 m/s`, run speed `6.0 m/s`, horizontal acceleration `18 m/s²`, deceleration/damping `22 m/s²` (crisp stop when input ends), shortest-arc yaw slerp (`10 rad/s`) toward movement vector.
- **Static World Colliders:** Authored strictly as simplified geometric proxies (cuboids for cabin walls/fences, cylinders for tree trunks/lamps, heightfield or simplified terrain mesh for plaza ground, invisible perimeter boundary fence around the village) — **never** auto-generated from high-poly render meshes.

### 4.3 Collision-Aware Third-Person Camera (`CameraManager`)

- **Follow Rig:** Orbits a smoothed shoulder/head pivot `(playerPos + (0, 1.45, 0))` at nominal boom distance `4.5m` (configurable per destination interior, e.g., `3.0m` indoors).
- **Clamps:** Pitch clamped to `[-12°, +55°]` (never flips under ground or over zenith); smooth exponential damping independent of FPS (`1 - Math.exp(-lambda * dt)`).
- **Anti-Clipping:** Every frame, casts a Rapier sphere/shapecast (`radius = 0.22m`) from pivot to desired camera position against the `CAMERA_OBSTRUCTION` collision group. If obstructed at distance `d`, pulls camera cleanly forward to `Math.max(0.8m, d - 0.15m)` with fast pull-in and smooth ease-out when unobstructed.
- **Cinematic Transitions (GSAP):** Calling `cameraManager.transitionTo(pose, duration)` snapshots the exact pre-transition `{ yaw, pitch, distance, pivot }` into a stack, locks player movement, runs a cancellable GSAP timeline (instant cut when `prefers-reduced-motion` is active), and guarantees `restorePreviousPose()` on exit or error.

---

## 5. Interaction System Design

### 5.1 Detection & Selection Rules

- Each scene registers its `InteractableContract` items with `InteractionManager` on `mount()` and unregisters them on `exit()`/`dispose()`.
- Detection evaluates all objects where `isAvailable() === true`:
  - **Entry rule:** `distance(player, target) <= target.enterRadius` (plus optional gentle forward-cone bonus so looking at one of two close objects prefers the aimed one).
  - **Exit hysteresis:** Once an object is the active candidate, it stays active until `distance > target.exitRadius` (where `exitRadius = enterRadius + 0.45m`) or another closer higher-priority object enters by a clear margin (`>= 0.3m`), eliminating prompt flicker at boundaries.
- Desktop users may also hover/click an in-range interactable, but **no experience relies exclusively on clicking tiny 3D hotspots**—proximity + `E` / mobile button + accessible destination quick-nav menu always work.

### 5.2 Activation Lifecycle & Safety Guarantees

1. **Debounce & Single Lock:** Ignore `interactPressed` if `< 250ms` since last trigger or if `activeInteractionId !== null`.
2. **Re-validate Availability:** Confirm `target.isAvailable()` immediately before execution.
3. **Lock World Controls:** Freeze player movement input (zeroing velocity), pause conflicting interactions, and surface loading indicator if async work begins.
4. **Execute Once with Guaranteed Recovery:**
   ```ts
   try {
     await target.onActivate(context);
   } catch (err) {
     logger.error('interaction.failed', { id: target.id, err });
     notifications.showRecoverableError('Unable to open this moment right now. Please try again.');
     target.onCleanup?.();
     await cameraManager.restoreSafeFollowState();
     playerController.unlock();
   }
   ```
5. **Cancellation & Scene Unload Safety:** Pressing `Escape` or triggering a scene unload invokes `activeTarget.onCancel?.()` via `AbortController`, cancels in-flight GSAP tweens and HTTP requests, runs `onCleanup()`, and unconditionally restores player control.

---

## 6. Destination & Scene Management

### 6.1 Village Spatial Topology (8 Destinations)

The **Christmas Village Central Plaza** serves as the always-resident hub (`~90m × 90m` explorable snow-dusted town square anchored by a glowing central Christmas tree, warm lanterns, wooden signposts with readable directional markers, and cobblestone radial paths leading to seven distinct landmarks):

| # | Destination | Spatial Position (Relative to Plaza) | Core Experience | Initial Playable Release Scope (per `SKILL.md`) |
|---|---|---|---|---|
| 1 | **Christmas Village** | Center `(0, 0, 0)` | Central plaza, tree, signposts, snow, orientation & fast-travel map | **Complete** |
| 2 | **The Letter House** | North-Center `(0, 0, -24)` | *Letters You Needed* — warm wooden study, letter table, envelope unseal, 2D reader | **Complete (Centerpiece)** |
| 3 | **New Year's Observatory** | North-East Ridge `(24, 3, -20)` | Authoritative `Asia/Manila` countdown to Jan 1, 2027, fireworks, welcome & resolutions | **Working entry + live countdown** (Full in Phase 5) |
| 4 | **The Cozy Cabin** | West `(-26, 0, -6)` | Animated hearth fireplace, opt-in ambient audio soundscape, relaxation controls | **Working entry + ambience** (Full in Phase 5) |
| 5 | **Mystery Gift Workshop** | East `(26, 0, -6)` | Curated mystery gift reveal boxes, categories, duplicate avoidance | **Working entry + initial reveal** (Full in Phase 5) |
| 6 | **The Wishing Garden** | South-West `(-20, 0, 20)` | Illuminated wishing garden, anonymous private/public wish submission, approved wish stars | **Working entry + submission** (Full in Phase 5) |
| 7 | **Kindness Square** | South-East `(20, 0, 20)` | Gratitude wall, appreciation messages, kindness chain, report & pagination | **Working entry + wall** (Full in Phase 5) |
| 8 | **Memory Lane** | South `(0, 0, 28)` | 2026 recap gallery, scrapbook, validated photo uploads, private time capsule | **Working entry + recap** (Full in Phase 5) |

> **Honest Scope Rule:** Per `SKILL.md`, unfinished interiors must never be misrepresented as complete. Destinations load progressively across Phase 4 and Phase 5, and any uncompleted interior during incremental milestones clearly shows its authentic milestone status rather than broken placeholders.

### 6.2 Lazy Loading & Memory Discipline

- **Startup Bundle:** Loads ONLY the core engine, Rapier WASM, player character, and lightweight exterior architecture of the Christmas Village Plaza.
- **Destination Streaming:** Interior props, high-resolution textures, and destination-specific audio (`LetterHouseScene`, `CozyCabinScene`, etc.) are lazy-loaded on demand when a visitor approaches or activates a portal, displaying a warm loading progress indicator and retry path on network failure.
- **Unload Disposal:** Leaving an interior scene runs `scene.exit()` → `scene.dispose()` → `resourceTracker.disposeAll()`, freeing geometries, materials, textures, and audio buffers while returning cleanly to the cached plaza spawn point outside the landmark door.

---

## 7. *Letters You Needed* — Centerpiece Architecture

### 7.1 Finite State Machine (`frontend/src/features/letters/letterStateMachine.ts`)

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> SELECTED : Visitor triggers Letter Table / selects category
    SELECTED --> OPENING : API returns eligible letter (200 OK)
    SELECTED --> IDLE : Empty state / API error / Cancel (Unlock controls)
    OPENING --> REVEALING : Camera focus + 3D envelope unseal complete (or skipped via Reduced Motion)
    OPENING --> CLOSING : Cancel (Esc)
    REVEALING --> READING : Progressive text reveal completes OR user clicks "Show Full Letter"
    REVEALING --> CLOSING : Cancel (Esc)
    READING --> ACTIONS : Reading controls active (Save, Copy, Share, Read Another, Close)
    ACTIONS --> SELECTED : "Read Another" (appends current public_id to exclude[])
    ACTIONS --> CLOSING : "Close" / Esc
    READING --> CLOSING : "Close" / Esc
    CLOSING --> IDLE : Overlay closed + Camera restored + Controls unlocked
```

- **State Guard:** Every transition is validated against an explicit transition table. Invalid transitions are rejected and logged.
- **Error Recovery:** Every non-`IDLE` state handles `ABORT` / `ERROR` by showing a gentle recoverable notice and offering `Retry` or `Return to Letter House` (transitioning cleanly through `CLOSING → IDLE`).

### 7.2 Hybrid 3D-to-2D Presentation & Accessibility

1. **3D Immersion:** Visitor walks up to the warm candlelit desk inside The Letter House → proximity prompt (`Press E / Tap — Open a Letter You Needed`).
2. **Cinematic Handoff:** `CameraManager` smoothly frames the wooden desk and wax-sealed envelope; GSAP animates the seal lift and flap opening (if `prefers-reduced-motion: reduce`, performs a gentle 200ms fade directly to reading).
3. **2D Reading Overlay:** Renders the letter in a high-contrast, responsive, serif/editorial HTML `<dialog>` overlay (focus-trapped, ARIA-labelled, scalable font size, scroll-safe on small screens). **Long letter text is never painted onto a 3D mesh texture.**
4. **Progressive Reveal:** Reveals paragraphs/lines smoothly with natural cadence, zero layout shift/clipping, and an always-visible **"Read full letter now"** button (plus instant display when reduced motion is enabled).

### 7.3 Curated Categories & Server-Authoritative Selection

All **8 required categories** (`for-the-tired`, `for-the-lonely`, `for-the-dreamers`, `for-the-overthinkers`, `for-the-strong-ones`, `new-beginnings`, `christmas-greetings`, `love-and-appreciation`) are stored in `letter_categories` and seeded/managed strictly through editorial review (`draft → in_review → published → archived`). No runtime AI generation of emotional or psychological advice is allowed.

**Server Selection Algorithm (`LetterSelectionService::selectRandom`):**
1. Accept optional `category` slug and bounded `exclude[]` list (max 50 recently viewed opaque `public_id`s).
2. Query `letters` WHERE `status = 'published'` AND `published_at <= NOW()` (and matching active category if supplied) AND `public_id NOT IN (exclude)`.
3. **Fallback 1 (Category Exhausted):** If count is 0 because all letters in that category are in `exclude[]`, retry the same category excluding only the single most recent `exclude[0]` (prevents immediate back-to-back repeat without dead-ending small categories) and return `meta.selection_note = 'cycle_reset'`.
4. **Fallback 2 (Category Has 0 Published Letters):** If the requested category has zero published letters overall, return a well-defined `meta.fallback = 'any_category'` result from all published letters (or explicit `empty_state` response if the entire catalog is empty).
5. **Privacy-Safe Actions:**
   - **Save locally:** Saves `{ public_id, title, category, saved_at }` in `localStorage` with an honest caption: *"Saved on this device only."*
   - **Copy:** Copies formatted title + body + attribution via Clipboard API with fallback and confirmation toast.
   - **Share:** Generates `/letters/{public_id}` which fetches `GET /api/v1/letters/{public_id}`—returning **only** the public published letter and zero visitor history or private metadata.

---

## 8. Database Schema & API Specification

### 8.1 Relational ERD (MySQL 8.0, `utf8mb4_unicode_ci`)

```mermaid
erDiagram
    users ||--o{ letters : "authors / reviews"
    users ||--o{ audit_logs : "performs"
    letter_categories ||--o{ letters : "categorizes"
    kindness_messages ||--o{ kindness_messages : "chains to (parent_id)"
    media_assets ||--o{ memories : "attaches to"

    users {
        bigint id PK
        char_26 public_id UK
        string name
        string email UK
        string password
        enum role "super_admin|moderator|editor"
        timestamp last_login_at
    }

    letter_categories {
        bigint id PK
        string slug UK
        string name
        string description
        int sort_order
        boolean is_active
    }

    letters {
        bigint id PK
        char_26 public_id UK
        bigint category_id FK
        string title
        text body
        string attribution "nullable"
        json tags
        enum status "draft|in_review|published|archived"
        bigint author_id FK
        bigint reviewed_by FK "nullable"
        timestamp reviewed_at "nullable"
        timestamp published_at "nullable"
    }

    gifts {
        bigint id PK
        char_26 public_id UK
        string category
        string title
        text description
        string payload_type "quote|illustration|keepsake|prompt"
        json payload
        int weight
        boolean is_active
        timestamp available_from "nullable"
        timestamp available_until "nullable"
    }

    wishes {
        bigint id PK
        char_26 public_id UK
        text content
        string display_alias "nullable, max 40"
        enum visibility "private|public"
        enum moderation_status "pending|approved|rejected"
        char_64 access_token_hash "nullable, for private retrieval"
        char_64 submitter_hash "salted daily hash for rate-limit"
        timestamp moderated_at "nullable"
        bigint moderated_by FK "nullable"
    }

    kindness_messages {
        bigint id PK
        char_26 public_id UK
        bigint parent_id FK "nullable"
        string message_type "gratitude|appreciation|chain"
        text content
        string display_alias "nullable, max 40"
        enum moderation_status "pending|approved|rejected"
        int report_count
        char_64 submitter_hash
        timestamp moderated_at "nullable"
        bigint moderated_by FK "nullable"
    }

    content_reports {
        bigint id PK
        char_26 public_id UK
        string reportable_type "wish|kindness|memory"
        bigint reportable_id
        string reason_code
        string details "nullable, max 300"
        enum status "open|resolved|dismissed"
        char_64 reporter_hash
        bigint resolved_by FK "nullable"
    }

    media_assets {
        bigint id PK
        char_26 public_id UK
        string storage_disk "private"
        string storage_path UK
        string mime_type
        int size_bytes
        int width
        int height
        char_64 sha256
        enum scan_status "pending|clean|rejected"
    }

    memories {
        bigint id PK
        char_26 public_id UK
        enum entry_type "recap|scrapbook|time_capsule"
        string title
        text body
        bigint media_asset_id FK "nullable"
        enum visibility "private|public"
        enum moderation_status "pending|approved|rejected"
        char_64 access_token_hash "nullable, required for private"
        timestamp unlock_at "nullable, time capsules"
        char_64 submitter_hash
    }

    celebration_resolutions {
        bigint id PK
        char_26 public_id UK
        text content
        string display_alias "nullable"
        enum visibility "private|public"
        enum moderation_status "pending|approved|rejected"
        char_64 submitter_hash
    }

    world_settings {
        string key PK
        json value
        timestamp updated_at
    }

    analytics_events {
        bigint id PK
        string event_name
        string destination_id "nullable"
        json metadata "strictly non-PII"
        timestamp occurred_at
    }

    audit_logs {
        bigint id PK
        bigint actor_id FK
        string action
        string target_type
        string target_public_id
        json before_state "nullable"
        json after_state "nullable"
        string ip_hash
        timestamp created_at
    }
```

**Indexing & Integrity Rules:**
- Every public-facing table uses a unique **26-char ULID (`public_id`)**; internal auto-increment `id` is used exclusively for internal MySQL B-tree joins and **never serialized** in public JSON responses.
- Composite indexes aligned with real query paths:
  - `letters(status, category_id, published_at)`
  - `wishes(visibility, moderation_status, created_at)`
  - `kindness_messages(moderation_status, parent_id, created_at)`
  - `memories(entry_type, visibility, moderation_status, unlock_at)`
  - `content_reports(status, reportable_type, reportable_id)`
  - `audit_logs(actor_id, created_at)` and `audit_logs(target_type, target_public_id)`
- All multi-step operations (moderation + audit log insert; upload metadata + memory creation; report increment + auto-flagging) run inside `DB::transaction()`.

### 8.2 REST API v1 Endpoints (`/api/v1`)

| Domain | Method & Route | Auth / Rate Limit | Purpose |
|---|---|---|---|
| **System** | `GET /api/v1/health` | Public (60/min) | Liveness + DB health status (no sensitive internals) |
| **World** | `GET /api/v1/world/config` | Public (60/min, cached) | Destination enabled flags, seasonal theme, New Year target timestamp |
| **Letters** | `GET /api/v1/letters/categories` | Public (60/min, cached) | Active 8 categories with published counts |
| **Letters** | `GET /api/v1/letters/random?category=&exclude=` | Public (60/min) | Server-authoritative eligible random letter with repeat avoidance & fallback |
| **Letters** | `GET /api/v1/letters/{publicId}` | Public (60/min) | Single **published** letter for public share links (404 for draft/archived) |
| **Gifts** | `GET /api/v1/gifts/categories` | Public (60/min) | Available gift categories |
| **Gifts** | `POST /api/v1/gifts/draw` | Public (30/min) | Server-selected mystery gift excluding recently drawn `public_id`s |
| **Wishes** | `GET /api/v1/wishes` | Public (60/min) | Paginated **approved + public** wishes only (for Wishing Garden stars) |
| **Wishes** | `POST /api/v1/wishes` | Public (5/min, 20/hr) | Create wish; forces `moderation_status = pending` on public wishes; returns one-time private token for private wishes |
| **Wishes** | `GET /api/v1/wishes/private/{publicId}` | Header `X-Private-Token` (20/min) | Constant-time hashed token verification to view own private wish |
| **Kindness** | `GET /api/v1/kindness` | Public (60/min) | Paginated **approved** gratitude messages & kindness chains |
| **Kindness** | `POST /api/v1/kindness` | Public (5/min, 20/hr) | Submit gratitude/appreciation/chain message (`pending` moderation) |
| **Reports** | `POST /api/v1/reports` | Public (10/min) | Report abusive wish, kindness message, or public memory; auto-flags at threshold |
| **Memories** | `GET /api/v1/memories` | Public (60/min) | Paginated **approved + public** 2026 recap & scrapbook items |
| **Memories** | `POST /api/v1/memories` | Public (3/min, 10/hr) | Create memory/time capsule + optional sanitized photo upload (`multipart/form-data`, max 5 MB) |
| **Memories** | `GET /api/v1/memories/private/{publicId}` | Header `X-Private-Token` (20/min) | Private time capsule retrieval; enforces `unlock_at <= server_now` before revealing body |
| **Media** | `GET /api/v1/media/{publicId}` | Public (approved) / Token (private) | Streams sanitized image from non-executable storage with `X-Content-Type-Options: nosniff` |
| **Celebrations** | `GET /api/v1/celebrations/time` | Public (60/min, `Cache-Control: no-store`) | Authoritative server time: `server_utc`, `manila_iso`, `target_manila_iso` (`2027-01-01T00:00:00+08:00`), `remaining_ms` |
| **Celebrations** | `GET / POST /api/v1/celebrations/resolutions` | Public (60/min GET, 5/min POST) | List approved public resolutions / submit new resolution (`pending` if public) |
| **Analytics** | `POST /api/v1/analytics/events` | Public (30/min) | Minimal allow-listed non-PII event beacons (destination entry, letter opened) |
| **Admin Auth** | `POST /api/v1/admin/login`, `POST /logout`, `GET /me` | Sanctum SPA + CSRF (5/min login) | Admin authentication; lockout on repeated failures |
| **Admin CMS** | `CRUD /api/v1/admin/letters`, `/gifts`, `/world/settings` | Auth + Role (`editor`/`super_admin`) | Editorial management, review/publish transitions, audit-logged |
| **Admin Mod** | `GET /api/v1/admin/moderation/queue`, `POST /decide` | Auth + Role (`moderator`/`super_admin`) | Approve/reject pending wishes, kindness, memories, resolutions, reports; audit-logged |
| **Admin Ops** | `GET /api/v1/admin/audit-logs`, `/analytics/summary` | Auth + Role (`super_admin`) | Paginated audit trail & privacy-preserving traffic overview |

---

## 9. Security & Privacy Architecture

Aligned with OWASP Top 10 / ASVS and [references/security.md](file:///d:/Coding%20Files/HolidayVerse/holidayverse-engineering/references/security.md):

1. **Zero Mandatory Visitor Registration & Data Minimization:**
   - Exploring all 8 destinations, reading letters, drawing gifts, and viewing approved wishes require zero login and collect zero PII (no email, name, or IP stored in plaintext).
   - Rate-limiting hashes visitor IP with a **daily rotating server salt** (`HMAC-SHA256(ip, daily_salt)`), preventing long-term user tracking while stopping spam floods.
2. **Server-Enforced Moderation & Integrity:**
   - Public submissions **never** accept `moderation_status`, `is_approved`, `role`, or `published_at` from request payloads (explicit `$request->validated()` allow-lists + guarded Eloquent attributes).
   - All user-submitted text is rendered strictly as plain text (`{{ text }}` in Vue; **never `v-html`**) and stripped of control characters/HTML tags server-side.
3. **Private Wishes & Time Capsules Protection:**
   - Private records receive a 256-bit cryptographically random token returned **once** upon creation (stored only as a SHA-256 hash in `access_token_hash`). Public listing endpoints strictly filter `where('visibility', 'public')->where('moderation_status', 'approved')` via mandatory Eloquent query scopes + Policy checks.
4. **Hardened File Uploads (Memory Lane):**
   - Enforce max upload size (`5 MB`) in both Nginx (`client_max_body_size`) and Laravel FormRequest.
   - Verify actual file content via `finfo` magic bytes (allow ONLY `image/jpeg`, `image/png`, `image/webp` — **explicitly reject SVG** due to embedded JS/XSS risk).
   - **Re-encode every uploaded image** server-side using `intervention/image` (`gd`/`imagick`) to a fresh WebP/JPEG at capped dimensions (`<= 1920px`), automatically destroying EXIF GPS metadata and polyglot script payloads.
   - Store under `storage/app/private/memories/{ulid}.webp` (outside `public/` webroot, non-executable) and serve strictly via Laravel authorization controller with `X-Content-Type-Options: nosniff` and `Content-Disposition: inline`.
5. **Admin Authentication & Authorization:**
   - Laravel Sanctum SPA cookie-based sessions with `HttpOnly`, `Secure`, `SameSite=Lax`, CSRF token verification, Argon2id password hashing, login throttling (5 attempts/min + exponential lockout), and strict RBAC Laravel Policies (`super_admin`, `moderator`, `editor`).
   - Every create/edit/publish/moderate/delete action writes an immutable entry to `audit_logs`.
6. **HTTP Security Headers (Nginx + Laravel Middleware):**
   - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
   - `Content-Security-Policy`: strict `default-src 'self'`; `script-src 'self' 'wasm-unsafe-eval'` (required for Rapier/Draco/KTX2 WASM without enabling JS `unsafe-eval`); `img-src 'self' data: blob:`; `connect-src 'self'`; `frame-ancestors 'none'`; `object-src 'none'`.
   - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
7. **Retention & Deletion Policy:**
   - Scheduled daily Laravel artisan command prunes expired `analytics_events` (> 90 days), rejected UGC (> 30 days), and orphaned pending uploads (> 24 hours).

---

## 10. Performance & Accessibility Strategy

### 10.1 Engineering Targets (To Be Verified by Real-Device Profiling)

Per `SKILL.md` and `references/performance.md`, these are **design goals—never claimed as achieved until measured** on representative desktop and mid-range mobile devices:

| Metric | Desktop Target | Mobile Target (Mid-Range) | Measurement Method |
|---|---|---|---|
| Frame Rate | 60 FPS (<= 16.6ms frame time) | >= 30 FPS (<= 33.3ms frame time) | Performance API + DevTools frame profiler |
| Draw Calls (Plaza) | <= 120 | <= 75 | `renderer.info.render.calls` |
| Active Triangles (Plaza) | <= 250k | <= 120k | `renderer.info.render.triangles` |
| Initial Critical Payload (Gzip/Brotli) | <= 2.5 MB (core JS + WASM + plaza shell) | <= 2.5 MB | Network waterfall (throttled Fast 4G) |
| Scene Unload Leak | 0 retained geometries/textures | 0 retained geometries/textures | `renderer.info.memory` diff + Chrome heap snapshot across 10 enter/exit cycles |

### 10.2 Graphics Quality Presets (User-Selectable + Auto-Heuristic)

| Setting | Low | Medium (Default Mobile) | High (Default Desktop) |
|---|---|---|---|
| Device Pixel Ratio Cap | `1.0` | `Math.min(dpr, 1.5)` | `Math.min(dpr, 2.0)` |
| Real-Time Shadows | Off (baked/blob shadow) | `1024×1024` PCFSoft | `2048×2048` PCFSoft |
| Snow Particles (Instanced) | `250` | `750` | `1,500` |
| View Distance / Fog | `55m` | `85m` | `130m` |
| Post-Processing / Bloom | Off | Off (emissive glow textures) | Selective subtle bloom (profiled) |

### 10.3 Asset Optimization Rules

- All 3D models delivered as **binary `.glb`** compressed with **Meshopt or Draco**; textures encoded as **KTX2 (Basis Universal)** where supported with WebP fallback; static building shading pre-baked into lightmaps.
- Repeated props (pine trees, lanterns, fences, ornaments, snow) rendered via `THREE.InstancedMesh` sharing single geometries and materials.
- Distant buildings use LOD levels; all assets tracked in `frontend/public/assets/manifest.json` with license, attribution, triangle count, and byte budget.

### 10.4 Accessibility & Inclusive UX

- **`prefers-reduced-motion`:** Automatically reduces snow velocity, converts camera transitions into calm cross-fades, displays letter text immediately (still toggleable), and pauses decorative camera sway.
- **Keyboard Accessibility:** Full keyboard navigation across menus, dialogs, destination fast-travel drawer, Letter House controls, and forms with visible focus rings and ARIA focus traps.
- **Audio Ethics:** Audio is muted/suspended until the visitor explicitly opts in via a clear sound toggle; never autoplays on page load.
- **Mobile Ergonomics:** Touch controls >= 44×44px (48×48px primary interact button), safe-area inset padding (`env(safe-area-inset-*)`), responsive typography readable without pinch-zooming.

---

## 11. Testing & Deployment Strategy

### 11.1 Test Pyramid

1. **Unit Tests (Vitest + Pest):** Letter 8-state FSM transitions & error recovery, input normalization & focus-loss zeroing, interaction hysteresis & debouncing, server `LetterSelectionService` exclusion/fallback rules, Philippine timezone countdown math, validation rules.
2. **Integration / Feature Tests (Laravel Pest + MySQL/SQLite):** Full REST contract verification, RBAC policies (`403` for unauthorized roles), private wish/capsule isolation (`404`/`403` without valid token), moderation gate (pending never leaked to public GET), rate-limit `429` enforcement, upload MIME/SVG/size rejection & EXIF stripping, audit log creation.
3. **End-to-End Tests (Playwright):**
   - First visit → world entry → plaza exploration (and 2D fallback test when WebGL disabled).
   - Approach Letter House → open envelope → progressive/instant read → save locally → copy → open share URL in fresh context → close & verify controls restored.
   - Submit public wish → verify absent publicly → admin login → approve → verify visible publicly.
   - Submit gratitude → report → moderator action.
   - Mobile viewport (`390×844` touch emulation) movement, camera, and interact button without blocking UI.
4. **3D & Physics Verification Harness:** Automated + manual checks for frame-rate independence (`30 FPS` vs `60 FPS` vs `120 FPS` displacement delta < 2%), wall/building collision integrity, camera anti-clipping, tab-blur movement stop, and 10× scene enter/exit memory disposal leak check.

### 11.2 Production Deployment Architecture (VPS + Nginx)

- **Server Topology:** Linux VPS (Ubuntu LTS), Nginx (TLS 1.3 via Let's Encrypt/Certbot, Brotli/Gzip, immutable cache headers on hashed `/assets/*`, proper MIME types for `.wasm`, `.glb`, `.ktx2`), PHP-FPM (`gd`, `intl`, `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `exif`, `opcache`), MySQL 8.0 (least-privilege app DB user), Supervisor managing `php artisan queue:work` + cron for `php artisan schedule:run`, optional local Redis for cache/rate-limits/queues.
- **Zero-Surprise Deployment Workflow:** CI runs lint + typecheck + unit/integration tests + production Vite build → artifact deployed to versioned release directory → `php artisan migrate --force` (after verified pre-deploy DB snapshot) → `config:cache` / `route:cache` / `view:cache` → symlink flip + PHP-FPM reload + queue restart → post-deploy smoke verification across live visitor & admin flows.
- **Backups & Rollback:** Automated daily encrypted `mysqldump --single-transaction` + private media backup shipped off-host, with tested restore drills documented in `DEPLOYMENT_GUIDE.md`; instant rollback via previous release symlink + down-migration/snapshot restore procedure.
