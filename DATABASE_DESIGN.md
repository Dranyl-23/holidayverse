# HolidayVerse 2026 — Database Design Specification

**Engine:** MySQL 8.0 (`utf8mb4_unicode_ci`) in Production; verified locally on MariaDB 10.11.19 + SQLite `:memory:` for PHPUnit  
**Identifier Policy:** Internal auto-increment `id` for B-tree joins; unique 26-character Crockford Base32 ULID `public_id` for all externally visible resources (never exposing sequential IDs).

---

## 1. Implemented Tables (Phases 1–4)

| Table | Migration | Key Columns & Constraints | Purpose |
|---|---|---|---|
| `users` | `0001_01_01_000000` | `id`, `name`, `email` (UK), `password` | Admin/moderator/editor accounts (RBAC columns added in Phase 6) |
| `cache`, `jobs` | `0001_01_01_000001/02` | Laravel defaults | Local DB cache & async queue tables |
| `world_settings` | `2026_12_24_000001` | `key` (PK, varchar 100), `value` (JSON), `updated_at` | Dynamic world config, destination status, feature flags, New Year target |
| `letter_categories` | `2026_12_24_000002` | `id`, `slug` (UK), `name`, `description`, `sort_order`, `is_active`, idx `(is_active, sort_order)` | Curated 8 categories for *Letters You Needed* |
| `letters` | `2026_12_24_000003` | `id`, `public_id` (char 26 UK), `category_id` (FK restrict), `title`, `body`, `attribution`, `tags` (JSON), `status`, `author_id` (FK), `reviewed_by` (FK), `reviewed_at`, `published_at`, idx `(status, category_id, published_at)` | Curated editorial letters with review & publish lifecycle |

---

## 2. Planned Tables (Phases 5–6 — Not Yet Migrated)

- **Phase 5:** `gifts`, `wishes`, `kindness_messages`, `content_reports`, `media_assets`, `memories`, `celebration_resolutions` (full ERD in [SYSTEM_ARCHITECTURE.md](file:///d:/Coding%20Files/HolidayVerse/SYSTEM_ARCHITECTURE.md#L380-L545)).
- **Phase 6:** `users.role` + `users.public_id`, `analytics_events`, `audit_logs`, Sanctum `personal_access_tokens` (if needed).
