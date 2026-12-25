# HolidayVerse 2026

**HolidayVerse 2026** is a public, explorable 3D Christmas and New Year digital village built with **Vue 3, TypeScript, Vite, Pinia, Vue Router, Three.js, GSAP, Rapier 3D, Laravel, and MySQL 8.0**.

Visitors explore a warm winter plaza without mandatory registration, step inside **The Letter House** for the centerpiece *Letters You Needed* experience, and journey across eight seasonal destinations culminating in the Philippine-time (`Asia/Manila`, UTC+8) countdown to January 1, 2027.

---

## Current Implementation Status

> **Transparent Status Rule:** This README distinguishes verified implemented behavior from planned phases.

| Area | Status | Details |
|---|---|---|
| **Phase 1: Foundation & Architecture** | **Completed** | Monorepo scaffold (`frontend/`, `backend/`, `infra/`), Git baseline, engineering skill at `.agents/skills/holidayverse-engineering/`, shared TS/Zod contracts, self-hosted 3D decoders (`draco`, `basis`), WebGL capability probe, Phase 1 Laravel API (`/api/v1/health`, `/api/v1/world/config`) verified against local MySQL/MariaDB. |
| **Phase 2: 3D World & Environment** | **Completed** | `WorldManager` (single WebGLRenderer & clamped-dt RAF loop), `SceneManager`, `AssetManager` (Draco/Meshopt/KTX2), `ResourceTracker` disposal, `EnvironmentManager` (deep pine-emerald twilight sky, fog, lighting, bounded instanced snow), opt-in `AudioManager`, complete stylized `VillagePlazaScene` (all 8 landmarks, instanced pines/lanterns/fence, signposts), live `Low`/`Medium`/`High` presets, and accessible 2D map fallback. |
| **Phase 3: Player Controller & Interaction Engine** | **Completed** | Normalized `InputManager` (WASD/Arrows/Shift/Drag/E/Space/Esc + mobile dual-thumb joystick & look pad + focus-loss zeroing), Rapier 3D `PhysicsManager` (60 Hz fixed step, 12 static collision proxies, camera obstruction raycast), stylized winter `CharacterAvatar` & `PlayerController`, anti-clipping `CameraManager`, proximity-with-hysteresis `InteractionManager`, all 8 landmark portals + 4 plaza signposts, and pause/controls overlay. |
| **Phase 4: *Letters You Needed*** | **Completed** | MySQL `letter_categories` & `letters` migrations, curated 8-category seeder (24 letters), server-authoritative `LetterSelectionService` & REST endpoints (`/categories`, `/random`, `/{publicId}`), 3D `LetterHouseScene` interior with animated wax-sealed envelope, full 8-state FSM, accessible 2D editorial reader (`LetterReaderOverlay.vue`), device-local save, copy, and public `/letters/{publicId}` share route (`LetterShareView.vue`). |
| **Phase 5: Remaining 6 Destinations** | **Completed** | All 7 Phase 5 DB tables migrated & seeded; REST APIs & interactive 3D/2D overlays live for **New Year's Observatory** (authoritative `Asia/Manila` countdown, 3D fireworks, resolutions), **The Cozy Cabin** (opt-in 3-channel soundscape mixer), **Mystery Gift Workshop** (weighted curated gift draws), **The Wishing Garden** (moderated public stars + token-protected private vault), **Kindness Square** (gratitude wall, kindness chains, abuse reporting with auto-hide at ≥3 reports), and **Memory Lane** (2026 recap + server-enforced time-locked capsules; photo sanitization cleanly gated on PHP `gd`). |
| **Phase 6: Backend, CMS & Admin** | **Completed** | Laravel Sanctum stateful SPA cookie auth + CSRF, Argon2id hashing, login throttling, deny-by-default RBAC (`super_admin`, `moderator`, `editor`), Letters Editorial CMS with mandatory 4-point publish checklist, Mystery Gifts CRUD, Unified Moderation Queue (strictly hiding private wishes & capsules from moderators), World Settings editor, immutable `audit_logs`, daily `holidayverse:prune-retention` cleanup, and strictly lazy-loaded `/admin/*` Vue CMS workspace (0 bytes in public bundle). |
| **Phase 7: Optimization, Security & QA** | **Completed** | `composer audit` (0 advisories), `npm audit --omit=dev` (0 prod / 0 Critical/High), OWASP hardening (N+1 moderation batching, duplicate-report griefing prevention, `no-store` sensitive headers, `memories` & `content_reports` composite indexes verified via MariaDB `EXPLAIN`), 3D GPU optimization (lazy bloom disposal, viewport intersection pause, batched streetlamp halos & deduplicated signboard textures), WCAG AA contrast & keyboard skip-link, 30/30 PHPUnit + 47/47 Vitest + live 10× disposal & E2E verification (`PERFORMANCE_GUIDELINES.md`, `TESTING_STRATEGY.md`, `SECURITY_REQUIREMENTS.md`). |
| **Phase 8: Production Deployment** | **Ready for VPS Cutover** | Hardened reverse-proxy trust (`bootstrap/app.php`), daily JSON structured logging (`config/logging.php`), production `.env.production.example`, complete Nginx TLS 1.3 / CSP (`wasm-unsafe-eval`) / `.wasm`/`.glb`/`.ktx2` MIME config + reusable OWASP header snippet, PHP-FPM, Supervisor, cron, atomic `deploy.sh` / `rollback.sh` / `backup.sh` / `restore-drill.sh` / `smoke-check.sh` (all 5 `bash -n` & LF verified), verified local MariaDB backup/restore parity drill (10/10 tables), CI security audits, and complete [DEPLOYMENT_GUIDE.md](file:///d:/Coding%20Files/HolidayVerse/DEPLOYMENT_GUIDE.md). *(Live VPS provisioning & TLS cutover execute once host/domain are supplied.)* |

---

## Repository Structure

```text
HolidayVerse/
├── .agents/skills/holidayverse-engineering/  # Mandatory engineering skill & references
├── frontend/                                 # Vue 3 + TypeScript + Vite + Three.js + Rapier
├── backend/                                  # Laravel REST API + MySQL 8.0
├── infra/                                    # Versioned Nginx & deployment configs
├── PROJECT_ANALYSIS.md                       # Repository & environment audit
├── SYSTEM_ARCHITECTURE.md                    # Target system architecture & ERD
├── IMPLEMENTATION_ROADMAP.md                 # 8-phase execution plan
├── TECHNICAL_DEBT_REPORT.md                  # Debt register & preventive guardrails
├── RISK_ASSESSMENT.md                        # Technical, security & schedule risk matrix
├── PRODUCT_REQUIREMENTS.md                   # Product scope & destination requirements
├── AGENT_COORDINATION.md                     # Role ownership & integration contracts
└── CHANGELOG.md                              # Versioned change history
```

---

## Local Development Setup

### Prerequisites
- **Node.js** `>= 20.19` & **npm**
- **PHP** `>= 8.3` with extensions: `pdo_mysql`, `mbstring`, `openssl`, `fileinfo`, `exif`, `xml`, `zip`, **`gd`** (required for Phase 5 Memory Lane image sanitization), **`intl`**
- **Composer** `>= 2.7`
- **MySQL 8.0**

### Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev          # http://localhost:5173 (proxies /api -> http://127.0.0.1:8000)
npm run typecheck    # Strict TypeScript check
npm run lint         # ESLint check
npm run test:unit    # Vitest unit suite
npm run build        # Production SPA build
```

### Backend (`backend/`)
```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve    # http://127.0.0.1:8000
php artisan test     # Pest / PHPUnit suite
```
