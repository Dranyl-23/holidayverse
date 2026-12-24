# HolidayVerse 2026 — REST API v1 Specification

**Base Path:** `/api/v1`  
**Envelope Contract:** Every JSON response returns `{ "data": <payload|null>, "meta": { "timestamp_utc": "<ISO-8601>", ... }, "error"?: { "code": "...", "message": "...", "details"?: {...} } }`.  
**Security Headers:** Applied via `SecurityHeadersMiddleware` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).  
**Rate Limit Isolation:** Write endpoints declare explicit Laravel named throttle buckets (e.g., `throttle:5,1,wishes_submit`) so public `GET` reads never consume submission quotas.

---

## 1. Implemented Endpoints (Phases 1–5)

| Method & Path | Rate Limit | Status | Description & Response |
|---|---|---|---|
| `GET /api/v1/health` | 60/min | **Implemented** | Executes live `SELECT 1` DB check; returns `status`, `database`, `timezone: Asia/Manila`, `server_time_utc`, `server_time_manila`. (`200` or `503`) |
| `GET /api/v1/world/config` | 60/min | **Implemented** | Returns `app_name`, `season`, `timezone`, `new_year_target_iso`, `features` (including runtime `memory_uploads_enabled` reflecting `gd` availability), and all 8 `destinations`. (`200`) |
| `GET /api/v1/letters/categories` | 60/min | **Implemented** | Returns active letter categories ordered by `sort_order` with live `published_count`. (`200`) |
| `GET /api/v1/letters/random` | 60/min | **Implemented** | Optional `category` slug & `exclude` ULIDs (max 50). Returns one eligible published letter plus `meta.selection_note` / `meta.fallback`. (`200`) |
| `GET /api/v1/letters/{publicId}` | 60/min | **Implemented** | Returns a single published letter for public sharing (`404` for invalid/unpublished). |
| `GET /api/v1/celebrations/time` | 60/min | **Implemented** | Returns authoritative `Asia/Manila` & UTC timestamps, `target_iso`, `remaining_ms`, and `has_arrived` with `Cache-Control: no-store`. |
| `GET /api/v1/celebrations/resolutions` | 60/min | **Implemented** | Paginated list of `public` + `approved` 2027 resolutions (`per_page` max 24). |
| `POST /api/v1/celebrations/resolutions` | 5/min (`resolutions_submit`) | **Implemented** | Submits a `public` (forced `pending` moderation) or `private` resolution (returns one-time `private_token`, SHA-256 stored server-side). (`201`) |
| `GET /api/v1/gifts/categories` | 60/min | **Implemented** | Lists active gift categories with currently available gift counts. |
| `POST /api/v1/gifts/draw` | 20/min (`gifts_draw`) | **Implemented** | Weighted random draw of an active in-window gift with optional `category` & `exclude` ULIDs; sets `meta.selection_note: cycle_reset` when history exhausts a category. |
| `GET /api/v1/wishes` | 60/min | **Implemented** | Paginated `public` + `approved` wishes for The Wishing Garden glowing star field. |
| `POST /api/v1/wishes` | 5/min (`wishes_submit`) | **Implemented** | Creates an anonymous wish (`public` always defaults to `pending`; `private` returns one-time `private_token`). Strips HTML and never trusts client moderation flags. (`201`) |
| `GET /api/v1/wishes/private/{publicId}` | 20/min (`private_lookup`) | **Implemented** | Authorizes access strictly via `X-Private-Token` header (`hash_equals` against SHA-256 hash). Returns `404` for invalid ULID or mismatched token. |
| `GET /api/v1/kindness` | 60/min | **Implemented** | Paginated `approved` root gratitude/appreciation messages with nested `approved` chain replies. |
| `POST /api/v1/kindness` | 5/min (`kindness_submit`) | **Implemented** | Submits gratitude, appreciation, or a threaded chain reply (`parent_public_id` validated against approved roots). Always enters `pending` moderation. (`201`) |
| `POST /api/v1/reports` | 10/min (`reports_submit`) | **Implemented** | Records abuse report for `wish`, `kindness_message`, `memory`, or `resolution`. Transactionally increments `report_count` and automatically returns items to `pending` at `>= 3` reports. (`201`) |
| `GET /api/v1/memories` | 60/min | **Implemented** | Paginated `public` + `approved` unlocked 2026 recap/scrapbook entries. |
| `POST /api/v1/memories` | 3/min (`memories_submit`) | **Implemented** | Creates recap, scrapbook, or time-locked capsule (forces `private` on `time_capsule`). Optional `photo` upload validates MIME magic bytes (JPEG/PNG/WebP only, 5 MB max), strips EXIF via GD re-encoding, and stores outside `public/`; returns `503 UPLOAD_SANITIZER_UNAVAILABLE` if PHP `gd` is absent. (`201`) |
| `GET /api/v1/memories/private/{publicId}` | 20/min (`private_lookup`) | **Implemented** | Authorizes via `X-Private-Token`. If `unlock_at` is still in the future, returns `is_locked: true` with `body: null` (never leaks sealed capsule text before unlock time). |
| `GET /api/v1/media/{publicId}` | 60/min | **Implemented** | Streams approved public sanitized images (or private images with matching `X-Private-Token`) with `X-Content-Type-Options: nosniff`. |

---

## 2. Planned Endpoints (Phase 6 — Not Yet Implemented)

- **Phase 6:** `/admin/login`, `/admin/logout`, `/admin/me`, `/admin/letters`, `/admin/gifts`, `/admin/moderation/queue`, `/admin/moderation/decide`, `/admin/world/settings`, `/admin/audit-logs`, `/admin/analytics/summary`.
