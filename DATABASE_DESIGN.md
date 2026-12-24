# HolidayVerse 2026 — Database Design Specification

**Engine:** MySQL 8.0 (`utf8mb4_unicode_ci`) in Production; verified locally on MariaDB 10.11.19 + SQLite `:memory:` for PHPUnit  
**Identifier Policy:** Internal auto-increment `id` for B-tree joins; unique 26-character Crockford Base32 ULID `public_id` for all externally visible resources (never exposing sequential IDs).

---

## 1. Implemented Tables (Phases 1–6 — Complete Schema)

| Table | Migration | Key Columns & Constraints | Purpose |
|---|---|---|---|
| `users` | `0001_01_01_000000`, `2026_12_25_000011` | `id`, `public_id` (char 26 UK), `name`, `email` (UK), `password` (Argon2id), `role` (`super_admin`/`moderator`/`editor`), `is_active`, `last_login_at`, idx `(role, is_active)` | Protected admin/moderator/editor RBAC accounts |
| `sessions`, `cache`, `jobs` | `0001_01_01_000000/01/02` | Laravel defaults | Stateful Sanctum SPA sessions, cache, and async job queue |
| `world_settings` | `2026_12_24_000001` | `key` (PK, varchar 100), `value` (JSON), `updated_at` | Dynamic world config, destination availability, feature flags, New Year target |
| `letter_categories` | `2026_12_24_000002` | `id`, `slug` (UK), `name`, `description`, `sort_order`, `is_active`, idx `(is_active, sort_order)` | Curated 8 categories for *Letters You Needed* |
| `letters` | `2026_12_24_000003` | `id`, `public_id` (char 26 UK), `category_id` (FK restrict), `title`, `body`, `attribution`, `tags` (JSON), `status`, `author_id` (FK), `reviewed_by` (FK), `reviewed_at`, `published_at`, idx `(status, category_id, published_at)` | Curated editorial letters with mandatory review & publish checklist lifecycle |
| `gifts` | `2026_12_24_000004` | `id`, `public_id` (char 26 UK), `category`, `title`, `description`, `payload_type`, `payload` (JSON), `is_active`, `available_from`, `available_until`, `weight`, idx `(is_active, category)` | Curated Mystery Gift Workshop surprises managed via Admin CMS |
| `wishes` | `2026_12_24_000005` | `id`, `public_id` (char 26 UK), `content`, `display_alias`, `visibility` (`private`/`public`), `moderation_status`, `private_token_hash` (char 64), `submitter_hash` (char 64), `report_count`, `moderated_by` (FK), `moderated_at`, idx `(visibility, moderation_status, created_at)` | Wishing Garden private-vault & moderated public star wishes |
| `kindness_messages` | `2026_12_24_000006` | `id`, `public_id` (char 26 UK), `parent_id` (self FK null-on-delete), `message_type`, `content`, `display_alias`, `moderation_status`, `submitter_hash`, `report_count`, `moderated_by` (FK), `moderated_at`, idx `(moderation_status, created_at)`, idx `(parent_id, moderation_status)` | Kindness Square gratitude wall & threaded kindness chains |
| `content_reports` | `2026_12_24_000007` | `id`, `public_id`, `reportable_type`, `reportable_id`, `reason_code`, `details`, `reporter_hash`, `status`, `resolved_by` (FK), `resolved_at` | Abuse reports with automatic re-moderation at `>= 3` reports |
| `media_assets` | `2026_12_24_000008` | `id`, `public_id` (char 26 UK), `disk`, `storage_path`, `mime_type`, `byte_size`, `width`, `height`, `sha256_hash`, `moderation_status`, `created_at` | Metadata for sanitized private-disk Memory Lane photos |
| `memories` | `2026_12_24_000009` | `id`, `public_id` (char 26 UK), `entry_type`, `title`, `body`, `media_asset_id` (FK), `visibility`, `moderation_status`, `unlock_at`, `private_token_hash`, `submitter_hash`, `report_count`, `moderated_by` (FK), `moderated_at` | Memory Lane 2026 recap gallery & server-enforced time-locked capsules |
| `celebration_resolutions` | `2026_12_24_000010` | `id`, `public_id` (char 26 UK), `content`, `display_alias`, `visibility`, `moderation_status`, `private_token_hash`, `submitter_hash`, `report_count`, `moderated_by` (FK), `moderated_at` | New Year's Observatory 2027 resolutions |
| `audit_logs` | `2026_12_25_000012` | `id`, `public_id` (char 26 UK), `actor_user_id` (FK null-on-delete), `actor_email`, `actor_role`, `action`, `target_type`, `target_public_id`, `before_state` (JSON), `after_state` (JSON), `reason`, `ip_hash`, `created_at` (append-only, no `updated_at`) | Immutable compliance & moderation trail blocking updates/deletes |
| `analytics_events` | `2026_12_25_000013` | `id`, `event_type`, `destination_id`, `event_date`, `event_count`, unique `(event_type, destination_id, event_date)` | Privacy-preserving daily aggregate counters (zero PII) |
