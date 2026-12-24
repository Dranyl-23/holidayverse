# HolidayVerse 2026 — Player Controller & Camera Specification

**Status:** Implemented (Phase 3)  
**Source Modules:** [InputManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/controls/InputManager.ts), [PhysicsManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/physics/PhysicsManager.ts), [PlayerController.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/player/PlayerController.ts), [CharacterAvatar.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/player/CharacterAvatar.ts), [CameraManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/core/CameraManager.ts), [MobileControlsOverlay.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/components/MobileControlsOverlay.vue)

---

## 1. Input Normalization Contract

All desktop and mobile input flows exclusively through `InputManager` into `PlayerInputState` (`moveX`, `moveY`, `lookX`, `lookY`, `sprintHeld`, `jumpPressed`, `interactPressed`, `pausePressed`). Scenes never attach raw keyboard listeners.

- **Desktop Controls:** `W/A/S/D` or Arrow keys walk, `Shift` sprint, left-drag canvas camera orbit, `E` interact, `Space` jump, `Escape` cancel active dialog or open Pause/Controls overlay.
- **Mobile Controls:** Left thumb virtual analog joystick (`pointerId`-tracked, `touch-action: none` isolated to joystick ring), right thumb touch-look pad, dedicated `50×50px` Jump button, and contextual vermilion Interact button when in range.
- **Stuck-Movement Prevention:** `window.blur`, `document.visibilitychange`, `lostpointercapture`, and `InputManager.setLocked(true)` unconditionally zero held keys and virtual joystick axes.

---

## 2. Physics & Locomotion Tuning

- **Physics Engine:** Rapier 3D WASM (`@dimforge/rapier3d-compat`) running a fixed `60 Hz` (`1/60s`) timestep accumulator (max 3 substeps per frame; delta clamped `<= 0.05s`).
- **Character Collider:** Kinematic position-based Capsule (`radius = 0.35m`, `halfHeight = 0.55m`, total height `1.8m`) with autostep (`0.35m` max height), `42°` max slope climb, and `0.32m` ground snap.
- **Movement Speeds:** Walk `4.4 m/s`, Sprint `7.0 m/s`, acceleration `22 m/s²`, deceleration `28 m/s²`, jump `6.4 m/s`, gravity `-18 m/s²`, shortest-arc facing turn rate `11 rad/s`.
- **Static World Colliders:** Simplified primitive cuboids/cylinders from `VILLAGE_COLLIDER_PROXIES` covering all 8 landmark buildings and all 4 village perimeter walls (`±44m`).

---

## 3. Collision-Aware Third-Person Camera

- **Follow Boom:** Nominal distance `5.8m` orbiting `(playerPos + (0, 1.55, 0))`, pitch clamped `[-10°, +52°]`, frame-rate-independent exponential pivot damping.
- **Anti-Clipping:** Every follow frame executes `PhysicsManager.castCameraObstructionRay()` (excluding the player collider) and pulls camera inward immediately to `Math.max(1.15m, hitDist - 0.35m)` on obstruction, relaxing smoothly when clear.
- **Focus Transitions:** `CameraManager.transitionTo()` snapshots the current `{ yaw, pitch, distance }` onto a stack and restores via `restoreFollow()` upon modal close, `Escape`, or error recovery (instant cut when `prefers-reduced-motion` is enabled).

---

## 4. Verified Acceptance Tests

Verified in [inputManager.spec.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/tests/unit/inputManager.spec.ts) and [playerPhysics.spec.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/tests/unit/playerPhysics.spec.ts):
- Diagonal movement normalized to unit magnitude.
- 30 FPS vs 60 FPS vs 120 FPS displacement variance verified `< 2%`.
- Character stops crisply when input ends or browser loses focus.
- Character cannot traverse through The Letter House wall or perimeter boundary walls.
- Camera obstruction ray detects building wall cleanly.
