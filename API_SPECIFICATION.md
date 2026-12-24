# HolidayVerse 2026 — REST API v1 Specification

**Base Path:** `/api/v1`  
**Envelope Contract:** Every JSON response returns `{ "data": <payload|null>, "meta": { "timestamp_utc": "<ISO-8601>", ... }, "error"?: { "code": "...", "message": "...", "details"?: {...} } }`.  
**Security Headers:** Applied via `SecurityHeadersMiddleware` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).

---

## 1. Implemented Endpoints (Phases 1–4)

| Method & Path | Rate Limit | Status | Description & Response |
|---|---|---|---|
| `GET /api/v1/health` | 60/min | **Implemented** | Executes live `SELECT 1` DB check; returns `status`, `database`, `timezone: Asia/Manila`, `server_time_utc`, `server_time_manila`. (`200` or `503`) |
| `GET /api/v1/world/config` | 60/min | **Implemented** | Returns `app_name`, `season`, `timezone`, `new_year_target_iso`, `features`, and all 8 `destinations`. (`200`) |
| `GET /api/v1/letters/categories` | 60/min | **Implemented** | Returns active letter categories ordered by `sort_order` with live `published_count` (never counting drafts/archived). (`200`) |
| `GET /api/v1/letters/random` | 60/min | **Implemented** | Query params: optional `category` slug, optional `exclude` (comma-separated or array of up to 50 ULIDs). Returns one eligible published letter (never internal `id`) plus `meta.selection_note` (`cycle_reset` / `empty_catalog`) or `meta.fallback` (`any_category`). (`200`) |
| `GET /api/v1/letters/{publicId}` | 60/min | **Implemented** | Returns a single **published** letter for public sharing. Returns `404` (`LETTER_NOT_FOUND`) for invalid ULIDs, drafts, in-review, or archived letters. |

---

## 2. Planned Endpoints (Phases 5–6 — Not Yet Implemented)

- **Phase 5:** `/celebrations/time`, `/celebrations/resolutions`, `/gifts/categories`, `/gifts/draw`, `/wishes`, `/wishes/private/{publicId}`, `/kindness`, `/reports`, `/memories`, `/memories/private/{publicId}`, `/media/{publicId}`.
- **Phase 6:** `/admin/login`, `/admin/logout`, `/admin/me`, `/admin/letters`, `/admin/gifts`, `/admin/moderation/queue`, `/admin/moderation/decide`, `/admin/world/settings`, `/admin/audit-logs`, `/admin/analytics/summary`.
