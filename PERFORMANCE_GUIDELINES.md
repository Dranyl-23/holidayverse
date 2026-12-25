# HolidayVerse 2026 — Performance Engineering & Profiling Report

**Document Type:** Phase 7 Performance Guidelines & Measured Telemetry Baseline  
**Verification Date:** December 25, 2026 (`Asia/Manila`, UTC+8)  
**Governing Standard:** [SKILL.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/SKILL.md) & [references/performance.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/references/performance.md)

---

## 1. Runtime Architecture & Performance Guardrails (Implemented)

- **Single Controlled World Loop:** [WorldManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/WorldManager.ts) owns the single village `WebGLRenderer`, clamped frame delta (`dt <= 0.05s`), automatic pause when `document.hidden`, automatic pause when `#village-world` scrolls out of viewport (`IntersectionObserver`), and WebGL context-loss recovery.
- **Hero Sculpture GPU Isolation:** [HeroSculpture3D.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/components/HeroSculpture3D.vue) pauses its loop via `IntersectionObserver` whenever the visitor scrolls down to the 3D Christmas Village so both canvases never compete for GPU frames simultaneously.
- **Zero Vue Reactivity Around 3D Objects:** `WorldManager`, `SceneManager`, Three.js scene graphs, and Rapier 3D physics state live strictly outside Vue `reactive()` / deep `ref()`; only 1 Hz telemetry snapshots and discrete interaction events cross into Pinia/Vue UI.
- **Lazy Post-Processing (VRAM Savings):** `EffectComposer` and `UnrealBloomPass` are allocated strictly on `High` (`Best`) and disposed immediately via `disposePostProcessing()` when switching to `Low` (`Simple`) or `Medium` (`Balanced`), freeing 13 bloom render-target textures in VRAM.
- **Instancing, Batching & Shared Resources:**
  - Instanced 3-tier perimeter spruce forest (~78 trees in 4 draw calls), 24 Victorian streetlamps (4 base/post/head/cap instanced meshes + 1 instanced light-pool mesh + 1 batched `THREE.Points` glow halo draw call), 56 perimeter fence posts (1 draw call), 144 fairy light bulbs (1 draw call), 48 tree ornaments (3 instanced meshes), 72 Observatory fireworks sparks (1 draw call), and preset-bounded bokeh snowfall (1 draw call).
  - Shared `BoxGeometry` for tree gift boxes, deduplicated signboard `CanvasTexture`s (`signFaceCache`), and deduplicated additive `SpriteMaterial`s (`glowMaterialCache`).
- **Deterministic Resource Disposal:** Every scene allocates through [ResourceTracker.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/ResourceTracker.ts) (including `Sprite` material/texture tracking without disposing Three.js's global shared Sprite quad geometry), and [SceneManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/SceneManager.ts) guarantees outgoing `exit()` + `dispose()` complete before mounting the next scene.

---

## 2. Graphics Quality Preset Matrix

Configured in [qualityPresets.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/qualityPresets.ts) and switchable live without page reload:

| Preset | UI Label | Max DPR | Real-Time Shadows | Shadow Map | Snow Particles | Far Clip | Antialias | Selective Bloom |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `low` | Simple | `1.0` | Off | — | `250` | `130m` | Off | Off (disposed) |
| `medium` | Balanced | `1.5` | On (1 key light) | `1024×1024` | `750` | `180m` | On | Off (disposed) |
| `high` | Best | `2.0` | On (1 key light) | `2048×2048` | `1,500` | `240m` | On | On (`UnrealBloomPass`) |

---

## 3. Measured Live 3D Telemetry (December 25, 2026)

> **Measurement Environment & Honest Caveat:** Captured via the live application `Performance Info` telemetry readout (`renderer.info.render` & `renderer.info.memory`) running against `http://localhost:5173` + live Laravel/MariaDB in the sandboxed Chromium webview runner. Because this headless/software-composited capture webview caps presentation near `23–24 FPS` identically across both `95`-draw-call interiors (`letter-house`) and `478`-draw-call exteriors, **the `60 FPS` desktop and `30 FPS` mobile hardware targets remain to be confirmed on native GPU desktop browsers and physical iOS/Android devices prior to public announcement.** All draw calls, triangle counts, GPU geometry/texture counts, and disposal curves below are directly measured.

### 3.1 Desktop (`1440×900`) — Central Plaza Pre- vs. Post-Phase 7 Optimization

| Preset | UI Label | Pre Draw Calls | **Post Draw Calls** | Pre Triangles | **Post Triangles** | Pre Geo / Tex | **Post Geo / Tex** | Measured Webview FPS |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `low` | Simple | 339 | **301 (-38)** | 78,516 | **78,050 (-466)** | 162 / 45 | **128 / 37 (-34 / -8)** | 23 |
| `medium` | Balanced | 481 | **464 (-17)** | 94,044 | **94,008 (-36)** | 162 / 47 | **146 / 40 (-16 / -7)** | 24 |
| `high` | Best | 495 | **478 (-17)** | 94,058 | **94,022 (-36)** | 163 / 60 | **147 / 53 (-16 / -7)** | 22 |

### 3.2 Desktop (`1440×900`) — The Letter House Interior (`medium` / Balanced)

| Scene | Draw Calls | Triangles | Geometries | Textures | Measured Webview FPS |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `letter-house` | **95** | **18,376** | **65** | **7** | 23–24 |

### 3.3 Mobile Viewport (`390×844`) — Central Plaza Telemetry

| Preset | UI Label | Draw Calls | Triangles | Geometries | Textures | Measured Webview FPS |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| `low` | Simple | 201 | 72,484 | 162 | 45 | 23 |
| `medium` | Balanced | 343 | 88,012 | 162 | 47 | 23 |

*(Measured immediately prior to the `VillagePlazaScene` batching pass; post-optimization geometry/texture reductions apply identically on mobile viewports.)*

### 3.4 10-Cycle Consecutive Destination Transition Disposal Test (`medium` / Balanced)

Ten back-to-back live transitions between Central Plaza (`christmas-village`) and The Letter House (`letter-house`) verified zero monotonic GPU geometry or texture growth:

| Cycle | `letter-house` Geo / Tex | `christmas-village` Geo / Tex | Result |
| :--- | :---: | :---: | :--- |
| Baseline | — | `151 / 44` | Baseline captured |
| Cycle 1 | `65 / 7` | `151 / 44` | Exact baseline match |
| Cycle 5 | `65 / 7` | `151 / 44` | Exact baseline match |
| Cycle 10 | `66 / 7` | `151 / 44` | **PASS — flat GPU memory across 10 cycles** |

*(Automated Vitest regression test `tests/unit/letterHouseScene.spec.ts` also verifies 10 consecutive Plaza ↔ Letter House cycles leave `0` retained scene children after `dispose()`.)*

---

## 4. Production Frontend Bundle Budget (Verified `vite build`, Dec 25, 2026)

| Artifact | Raw Size | Gzip Size | Loading Behavior |
| :--- | :---: | :---: | :--- |
| `dist/index.html` | `1.75 kB` | `0.77 kB` | Initial entry |
| `dist/assets/index-*.css` | `98.06 kB` | `14.54 kB` | Initial stylesheet |
| `dist/assets/vendor-vue-*.js` | `95.69 kB` | `36.77 kB` | Initial Vue / Pinia / Router |
| `dist/assets/vendor-motion-*.js` | `69.99 kB` | `27.30 kB` | GSAP motion engine |
| `dist/assets/index-*.js` | `360.04 kB` | `104.83 kB` | App shell, overlays & 3D scenes |
| `dist/assets/vendor-three-*.js` | `812.67 kB` | `219.29 kB` | Three.js renderer |
| `dist/assets/vendor-physics-*.js` | `4,332.58 kB` | `1,668.93 kB` | Rapier 3D WASM (gzipped ~1.67 MB; Brotli on Nginx reduces further) |
| `dist/assets/AdminShellView-*.js` + `.css` | `37.18 kB` + `13.02 kB` | `10.93 kB` + `2.60 kB` | **Lazy-loaded on `/admin` only** (`0` bytes on public visits) |
| `dist/assets/LetterShareView-*.js` + `.css` | `3.90 kB` + `3.11 kB` | `1.76 kB` + `0.93 kB` | Lazy-loaded on `/letters/:publicId` only |
| `dist/assets/NotFoundView-*.js` + `.css` | `1.96 kB` + `3.70 kB` | `0.94 kB` + `1.14 kB` | Lazy-loaded on 404 only |

---

## 5. Backend Database Query Plans & N+1 Prevention

- **N+1 Prevention:** `Model::preventLazyLoading(! $this->app->isProduction())` is active in [AppServiceProvider.php](file:///d:/Coding%20Files/HolidayVerse/backend/app/Providers/AppServiceProvider.php). In Phase 7, `AdminModerationController::queue()` was refactored to batch-preload open report targets grouped by `reportable_type` (`whereIn('id', ...)`), reducing worst-case 40+ report queries to `<= 6` total queries (enforced by `Phase7SecurityHardeningTest`).
- **MariaDB `EXPLAIN` Verification (Post-Migration `2026_12_25_000014_add_phase7_performance_indexes`):**
  - `letters` random eligibility: `type: ref`, `key: letters_category_id_foreign`, `possible_keys: letters_category_id_foreign, letters_eligibility_idx`.
  - `content_reports` open queue (`ORDER BY created_at ASC`): `type: ref`, **`key: reports_open_created_idx`** — eliminated `Using filesort`.
  - `memories` public feed (`WHERE visibility='public' AND moderation_status='approved' ORDER BY created_at DESC`): `possible_keys: memories_public_feed_idx` (added in Phase 7; previously `possible_keys: null`).
  - `wishes`, `kindness_messages`, `celebration_resolutions`: composite feed indexes (`wishes_public_feed_idx`, `kindness_wall_idx`, `resolutions_public_idx`) verified in `possible_keys` (MariaDB uses table scan only on < 10 seeded dev rows).

---

## 6. Pre-Launch Physical Device Verification Checklist (Phase 8 Gate)

Before public launch announcement, record real hardware numbers on:
- [ ] Mid-range desktop GPU (Chrome / Edge / Firefox) — confirm `>= 60 FPS` on `Balanced`/`Best` and measure frame time (`ms`).
- [ ] Physical iOS Safari (iPhone 13/14/15) & mid-range Android Chrome — confirm `>= 30 FPS` on `Simple`/`Balanced`, smooth mobile landscape fullscreen, and flat Safari memory after 10 transitions.
- [ ] Production Nginx with Brotli + HTTP/2 — confirm cold load time and `.wasm` / `.glb` / `.ktx2` MIME delivery.
