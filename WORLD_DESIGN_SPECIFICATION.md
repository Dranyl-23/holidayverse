# HolidayVerse 2026 — World Design Specification

**Status:** Phases 2–5 Implemented (`VillagePlazaScene.ts`, `LetterHouseScene.ts`, `villageInteractables.ts`, and all 8 interactive destinations live in both 3D and accessible 2D modes)  
**Source of Truth in Code:** [villageTopology.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/villageTopology.ts), [VillagePlazaScene.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/VillagePlazaScene.ts), [LetterHouseScene.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/LetterHouseScene.ts)

---

## 1. Visual Art Direction (Aligned with `UI_UX_GUIDELINES.md`)

- **Atmosphere:** Deep pine-emerald winter twilight sky (`#021B10` zenith → `#063621` mid → `#164F37` horizon), matching exponential fog, twinkling overhead starfield, and warm golden plaza candlelight.
- **Materials & Palette:**
  - Warm ivory-cream snow ground (`#F5F1E9`) rather than sterile clipped white.
  - Forest evergreen pines (`#005A32` / `#033820`).
  - Warm cream cottage stone & plaster (`#F2ECE1`) with natural timber framing (`#6F4B32`).
  - Clearcoat frosted-glass sculptural ornaments and gallery panels (`MeshPhysicalMaterial` without multi-pass transmission overhead).
  - Electric holly-vermilion accents (`#FF4310`) marking the rotating central tree asterisk star topper, Letter House wax seal, gift ribbons, celebration firework bursts, and Memory Lane time-capsule finial.

---

## 2. Spatial Coordinate System & Village Layout

Units are **meters** (`1 Three.js unit = 1m`), `+Y` is up, `-Z` is North. Playable boundary extends `±44m` along X and Z (framed by wooden perimeter fence posts and 72 instanced evergreen pines).

| # | Destination ID | Coordinates `(X, Y, Z)` | Entrance `(X, Y, Z)` | 3D Exterior / Interior Architecture | Interactive Experience (Live) |
|---|---|---|---|---|---|
| 1 | `christmas-village` | `(0, 0, 0)` | `(0, 0, 9)` | Circular cobblestone plaza, 4-tier central Christmas tree, instanced vermilion & glass ornaments, rotating sculptural asterisk topper, 4 directional signposts | Third-person Rapier 3D exploration, tree & signpost inspection, quick-travel bar |
| 2 | `letter-house` | `(0, 0, -24)` | `(0, 0, -18.5)` | North-center cream cottage + full 3D candlelit study interior (`LetterHouseScene.ts`) with wooden desk & GSAP wax-seal envelope unsealing | **Letters You Needed** 8-category curated reader, progressive reveal, local save, copy, `/letters/:publicId` sharing |
| 3 | `new-years-observatory` | `(24, 2.2, -20)` | `(19.5, 0.4, -15.5)` | Elevated terrace plinth, stone tower, brass balcony, rotating emerald dome + telescope, exterior countdown plaque, 72-spark instanced fireworks emitter | Authoritative `Asia/Manila` countdown to 2027, celebration fireworks trigger, moderated/private resolutions |
| 4 | `cozy-cabin` | `(-26, 0, -6)` | `(-20.5, 0, -4.5)` | Timber hearth cabin, snow-capped roof, stone chimney, animated glowing fireplace window | Warm fireplace pause overlay with strictly opt-in 3-channel audio mixer (fire, wind, chimes) & reduced-motion toggle |
| 5 | `gift-workshop` | `(26, 0, -6)` | `(20.5, 0, -4.5)` | Cream & evergreen workshop hall, illuminated display bay, stacked ribboned sculptural gift boxes | Curated Mystery Gift Workshop category draw with weighted server selection & repeat avoidance |
| 6 | `wishing-garden` | `(-20, 0, 20)` | `(-15.5, 0, 15.5)` | Circular stone terrace, frosted-glass wishing well, evergreen archway, orbiting cluster of glowing wish stars | Approved public wish stars gallery, anonymous public/private wish submission, private vault token unlock, reporting |
| 7 | `kindness-square` | `(20, 0, 20)` | `(15.5, 0, 15.5)` | Open 4-pillar lantern pavilion with illuminated gratitude wall board | Paginated gratitude wall, threaded kindness chain replies, moderation gating, community abuse reporting |
| 8 | `memory-lane` | `(0, 0, 28)` | `(0, 0, 22)` | Frosted-glass colonnade gallery arches topped with a vermilion time-capsule finial | 2026 recap gallery, private time-locked New Year capsules (server-enforced `unlock_at`), sanitized upload pipeline |

---

## 3. Collision Proxy Separation

Visual meshes are **never** used as Rapier physics trimeshes. `VILLAGE_COLLIDER_PROXIES` in [villageTopology.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/villageTopology.ts) defines 12 clean primitive colliders (8 landmark cuboids/cylinders + 4 perimeter walls), and `LETTER_HOUSE_COLLIDER_PROXIES` in [LetterHouseScene.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/LetterHouseScene.ts) defines interior room bounds and desk collision proxies for `PhysicsManager`.
