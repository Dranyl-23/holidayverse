# HolidayVerse 2026 — World Design Specification

**Status:** Phase 2 Exterior Plaza Implemented (`VillagePlazaScene.ts`); Interiors & Interactions Planned (Phases 3–5)  
**Source of Truth in Code:** [villageTopology.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/villageTopology.ts) & [VillagePlazaScene.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/VillagePlazaScene.ts)

---

## 1. Visual Art Direction (Aligned with `UI_UX_GUIDELINES.md`)

- **Atmosphere:** Deep pine-emerald winter twilight sky (`#021B10` zenith → `#063621` mid → `#164F37` horizon), matching exponential fog, twinkling overhead starfield, and warm golden plaza candlelight.
- **Materials & Palette:**
  - Warm ivory-cream snow ground (`#F5F1E9`) rather than sterile clipped white.
  - Forest evergreen pines (`#005A32` / `#033820`).
  - Warm cream cottage stone & plaster (`#F2ECE1`) with natural timber framing (`#6F4B32`).
  - Translucent frosted-glass sculptural ornaments and gallery panels (`MeshPhysicalMaterial`).
  - Electric holly-vermilion accents (`#FF4310`) marking the rotating central tree asterisk star topper, Letter House wax seal, gift ribbons, and Memory Lane time-capsule finial.

---

## 2. Spatial Coordinate System & Village Layout

Units are **meters** (`1 Three.js unit = 1m`), `+Y` is up, `-Z` is North. Playable boundary extends `±44m` along X and Z (framed by wooden perimeter fence posts and 72 instanced evergreen pines).

| # | Destination ID | Coordinates `(X, Y, Z)` | Entrance `(X, Y, Z)` | Exterior Landmark Features (Implemented Phase 2) | Interior / Experience (Planned) |
|---|---|---|---|---|---|
| 1 | `christmas-village` | `(0, 0, 0)` | `(0, 0, 9)` | Circular cobblestone plaza, 4-tier central Christmas tree, instanced vermilion & glass ornaments, rotating sculptural asterisk topper, 4 directional signposts | Phase 3 walking & plaza interactions |
| 2 | `letter-house` | `(0, 0, -24)` | `(0, 0, -18.5)` | North-center cream cottage, deep evergreen pitched roof, candlelit windows, stone porch, vermilion wax-seal crest | Phase 4 *Letters You Needed* study, desk, envelope & 2D reader |
| 3 | `new-years-observatory` | `(24, 2.2, -20)` | `(19.5, 0.4, -15.5)` | Elevated snow ridge, cylindrical stone tower, brass balcony ring, rotating emerald dome + telescope, bright emerald countdown beacon | Phase 5A authoritative `Asia/Manila` countdown, fireworks & resolutions |
| 4 | `cozy-cabin` | `(-26, 0, -6)` | `(-20.5, 0, -4.5)` | Timber hearth cabin, snow-capped roof, stone chimney, animated glowing fireplace window | Phase 5B fireplace interior & ambient soundscape mixer |
| 5 | `gift-workshop` | `(26, 0, -6)` | `(20.5, 0, -4.5)` | Cream & evergreen workshop hall, illuminated display bay, stacked ribboned sculptural gift boxes | Phase 5C curated Mystery Gift reveal |
| 6 | `wishing-garden` | `(-20, 0, 20)` | `(-15.5, 0, 15.5)` | Circular stone terrace, frosted-glass wishing well, evergreen archway, orbiting cluster of glowing wish stars | Phase 5D private/public wishes & moderated wish stars |
| 7 | `kindness-square` | `(20, 0, 20)` | `(15.5, 0, 15.5)` | Open 4-pillar lantern pavilion with illuminated gratitude wall board | Phase 5E gratitude wall, kindness chain & reporting |
| 8 | `memory-lane` | `(0, 0, 28)` | `(0, 0, 22)` | Frosted-glass colonnade gallery arches topped with a vermilion time-capsule finial | Phase 5F 2026 recap, scrapbook uploads & private time capsules |

---

## 3. Collision Proxy Separation

Visual meshes are **never** used as Rapier physics trimeshes. `VILLAGE_COLLIDER_PROXIES` in [villageTopology.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/villageTopology.ts) defines 12 clean primitive colliders (8 landmark cuboids/cylinders + 4 perimeter walls) ready for direct registration in Phase 3's `PhysicsManager`.
