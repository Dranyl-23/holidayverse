# HolidayVerse 2026 — 3D Engineering Guide

**Status:** Phase 2 Core Engine Implemented (`WorldManager`, `SceneManager`, `AssetManager`, `ResourceTracker`, `EnvironmentManager`, `AudioManager`, `VillagePlazaScene`)  
**Governing Reference:** [.agents/skills/holidayverse-engineering/references/threejs-engineering.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/references/threejs-engineering.md)

---

## 1. Non-Negotiable Runtime Rules

1. **Single Renderer & Single RAF Loop:** [WorldManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/WorldManager.ts) creates and owns the only `THREE.WebGLRenderer`, `THREE.PerspectiveCamera`, and `requestAnimationFrame` loop in the application. Components and destination scenes must never instantiate secondary renderers or animation loops.
2. **Strict Vue Reactivity Boundary:** `WorldManager`, `THREE.Scene`, `THREE.Object3D`, and `RAPIER.World` instances must **never** be placed inside Vue `reactive()` or deep `ref()`. State flows from `WorldManager` to Vue exclusively via typed callbacks sampled at 1 Hz (`onTelemetry`) or discrete lifecycle events (`onLoadingProgress`, `onReady`, `onContextLost`, `onError`).
3. **Delta Clamping & Tab Suspension:** Every frame delta is clamped through `clampFrameDelta(rawDt)` (`<= 0.05s`). When `document.hidden === true`, simulation and rendering pause automatically and `AudioManager` suspends.
4. **Deterministic GPU Resource Disposal:** Every scene owns a [ResourceTracker.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/ResourceTracker.ts) instance. All allocated geometries, materials, textures, render targets, and event listeners are tracked and disposed in `scene.dispose()` prior to mounting the next scene.
5. **Self-Hosted Compression Decoders:** [AssetManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/AssetManager.ts) wires `DRACOLoader` (`/decoders/draco/`), `KTX2Loader` (`/decoders/basis/`), and `MeshoptDecoder` strictly from local self-hosted binaries—zero third-party CDN calls at runtime.

---

## 2. Quality Preset Matrix (`qualityPresets.ts`)

| Preset | Max DPR | Real-Time Shadows | Shadow Map | Snow Particles (Instanced) | Fog Density | Far Clip |
|---|---|---|---|---|---|---|
| `low` | `1.0` | Off | — | `250` | `0.0145` | `130m` |
| `medium` | `1.5` | On (PCFSoft) | `1024×1024` | `750` | `0.0105` | `180m` |
| `high` | `2.0` | On (PCFSoft) | `2048×2048` | `1,500` | `0.0085` | `240m` |

Switching presets via `WorldManager.setQualityPreset()` updates renderer DPR, shadow map allocation, fog, far clip, and snow count live without reloading the page.

---

## 3. Instancing & Draw-Call Discipline

Repeated village props are batched via `THREE.InstancedMesh` sharing single geometries and materials:
- **72 perimeter pine trees:** 2 draw calls (trunks + cones).
- **24 plaza path lanterns:** 2 draw calls (posts + glowing globes).
- **56 wooden perimeter fence posts:** 1 draw call.
- **36 central tree ornaments:** 2 draw calls (vermilion + frosted glass).
- **250–1,500 snow particles:** 1 draw call.

---

## 4. Opt-In Audio & WebGL Fallback

- [AudioManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/environment/AudioManager.ts) remains silent and does not even instantiate `AudioContext` until the visitor explicitly enables audio.
- [webglCapabilities.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/webglCapabilities.ts) probes WebGL before mounting `WorldManager`; if unavailable (or if the visitor selects "2D Map"), [Fallback2DVillageView.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/features/fallback2d/Fallback2DVillageView.vue) renders an accessible interactive 2D map from the exact same `VILLAGE_LANDMARKS` coordinates.
