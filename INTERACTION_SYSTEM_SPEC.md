# HolidayVerse 2026 — Interaction System Specification

**Status:** Implemented (Phase 3)  
**Source Modules:** [interaction.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/contracts/interaction.ts), [InteractionManager.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/interaction/InteractionManager.ts), [villageInteractables.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/villageInteractables.ts), [InteractionPromptHud.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/components/InteractionPromptHud.vue), [DestinationInspectModal.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/components/DestinationInspectModal.vue)

---

## 1. Interactable Contract

Every interactive object implements `InteractableContract`:
- Stable `id`, `type`, `position`, `enterRadius`, `exitRadius` (`> enterRadius`), `priority`, `promptLabel`, `actionHint`
- `isAvailable(): boolean`
- `onActivate(ctx: InteractionContext): Promise<void>`
- Optional `onCancel?()` and `onCleanup?()`

---

## 2. Detection, Hysteresis & Locking Rules

1. **Enter/Exit Hysteresis:** An object enters candidacy at `distance <= enterRadius` and remains selected until `distance > exitRadius` (minimum `+0.35m` buffer) or a closer candidate beats its facing-weighted score by at least `0.35m`. This eliminates prompt flicker at overlapping boundaries.
2. **Debounced Single Activation:** `InteractionManager.activateCandidate()` enforces a `250ms` debounce and locks `activeId` while executing so rapid `E` presses or double-taps cannot trigger duplicate interactions.
3. **Cancellation & Error Recovery:** Each activation receives an `AbortController.signal`. Pressing `Escape` or unloading the scene invokes `cancelActive()` → aborts signal → runs `onCancel()` and `onCleanup()` → restores follow camera → unlocks `PlayerController`. Any thrown exception surfaces a recoverable error toast and unconditionally unlocks player controls in `finally`.
4. **Accessible Trigger Parity:** Every active prompt renders as an accessible `>= 48px` clickable/tappable HUD pill (`InteractionPromptHud.vue`) alongside `<kbd>E</kbd>` and the dedicated mobile touch Interact button—no experience depends solely on clicking tiny 3D hotspots.

---

## 3. Registered Village Interactables (Phase 3 Baseline)

- **8 Destination Entrances:** Central Christmas Tree + all 7 surrounding landmark entrances (`portal-letter-house`, `portal-new-years-observatory`, `portal-cozy-cabin`, `portal-gift-workshop`, `portal-wishing-garden`, `portal-kindness-square`, `portal-memory-lane`). Phase 4 replaces `portal-letter-house` with the full *Letters You Needed* Letter House transition.
- **4 Directional Plaza Signposts:** North, East, West, and South wayfinding signposts around the central cobblestone ring.
