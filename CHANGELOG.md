# Changelog

All notable changes to **HolidayVerse 2026** are documented in this file.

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
