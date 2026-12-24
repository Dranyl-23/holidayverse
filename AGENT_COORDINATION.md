# HolidayVerse 2026 — Agent Coordination & Ownership Protocol

**Status:** Active (Phase 1)  
**Governing Standard:** [.agents/skills/holidayverse-engineering/SKILL.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/SKILL.md)

---

## 1. Role & Module Ownership Matrix

No agent may modify files outside its owned boundary without coordinating interface/contract updates through the **Architect** first.

| Role | Owned Paths & Modules | Primary Responsibilities |
|---|---|---|
| **Architect** | Root docs, `.agents/`, `frontend/src/contracts/`, `frontend/src/app/`, `infra/`, CI configs | Shared contracts, API envelopes, architectural decisions, cross-module integration reviews |
| **3D Engineer** | `frontend/src/world/core/`, `frontend/src/world/player/`, `frontend/src/world/physics/`, `frontend/src/world/controls/`, `frontend/src/world/interaction/` | Single renderer/RAF loop, `SceneManager`, `CameraManager`, `AssetManager`, `ResourceTracker`, Rapier 3D physics, `PlayerController`, `InteractionManager` |
| **Environment Engineer** | `frontend/src/world/environment/`, `frontend/src/world/scenes/`, `frontend/public/assets/` | Village plaza & destination 3D geometry, collision proxies, lighting, snow, ambient audio, asset manifest & licensing |
| **Experience Engineer** | `frontend/src/features/`, `frontend/src/components/`, `frontend/src/services/`, `frontend/src/styles/` | *Letters You Needed* FSM & 2D reader, destination overlays, mobile HUD/joystick UI, 2D WebGL fallback, Admin CMS views, WCAG accessibility |
| **Backend Engineer** | `backend/` (`app/`, `database/`, `routes/`, `config/`, `tests/`) | Laravel REST API v1, MySQL 8.0 schema, FormRequests, Policies, Services, moderation workflows, media sanitization, Sanctum auth, audit logs |
| **QA / Security Engineer** | `frontend/tests/`, `backend/tests/`, security & performance verification reports | Unit/integration/E2E suites, 3D/physics verification, OWASP audits, real-device profiling, release gates |

---

## 2. Mandatory Integration Rules

1. **Contract-First Changes:** Any change to API payload shapes, `InteractableContract`, `SceneLifecycle`, or `PlayerInputState` must update `frontend/src/contracts/` and the corresponding Laravel `FormRequest`/`Resource` in the same coordinated change.
2. **Reactivity Isolation:** `Experience Engineer` code must never wrap Three.js or Rapier instances owned by `3D Engineer` in Vue `reactive()` or deep `ref()`.
3. **No Mock-Only Sign-Off:** Features requiring Laravel persistence are never marked done until verified against real API endpoints and database state.
4. **Evidence-Based Reporting:** Every completed phase or task must report files changed, commands/tests executed, actual results, limitations, and remaining work per `.agents/skills/holidayverse-engineering/templates/completion-report.md`.
5. **Test Integrity:** Failing tests must never be deleted or weakened to produce a green build.
