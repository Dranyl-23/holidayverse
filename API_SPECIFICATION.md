# HolidayVerse 2026 — REST API v1 Specification

**Base Path:** `/api/v1`  
**Envelope Contract:** Every JSON response returns `{ "data": <payload|null>, "meta": { "timestamp_utc": "<ISO-8601>", ... }, "error"?: { "code": "...", "message": "...", "details"?: {...} } }`.  
**Security Headers:** Applied via `SecurityHeadersMiddleware` (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`).  
**Admin Authentication:** Laravel Sanctum SPA stateful cookies (`GET /sanctum/csrf-cookie` + `X-XSRF-TOKEN` + `HttpOnly`, `SameSite=Lax`, Argon2id password hashing, deny-by-default RBAC Policies & Gates).

---

## 1. Public Visitor Endpoints (Phases 1–5)

| Method & Path | Rate Limit | Description |
|---|---|---|
| `GET /api/v1/health` | 60/min | Live `SELECT 1` DB check + authoritative `Asia/Manila` & UTC timestamps (`200` / `503`). |
| `GET /api/v1/world/config` | 60/min | Dynamic `world_settings`, feature flags (including runtime `gd` photo-upload availability), and all 8 destinations. |
| `GET /api/v1/letters/categories` | 60/min | Active *Letters You Needed* themes with live published counts. |
| `GET /api/v1/letters/random` | 60/min | Eligible published letter with optional `category` & `exclude` ULIDs. |
| `GET /api/v1/letters/{publicId}` | 60/min | Single published letter for public sharing (`404` for drafts/archived). |
| `GET /api/v1/celebrations/time` | 60/min | Authoritative `Asia/Manila` countdown snapshot (`Cache-Control: no-store`). |
| `GET / POST /api/v1/celebrations/resolutions` | 60/min · 5/min | Public approved 2027 resolutions & moderated/private submission. |
| `GET /api/v1/gifts/categories` & `POST /api/v1/gifts/draw` | 60/min · 30/min | Active Mystery Gift categories and weighted repeat-avoiding surprise draw. |
| `GET / POST /api/v1/wishes` & `GET /api/v1/wishes/private/{publicId}` | 60/min · 5/min · 20/min | Public approved wishes, anonymous submission, and `X-Private-Token` private vault unlock. |
| `GET / POST /api/v1/kindness` | 60/min · 5/min | Paginated gratitude wall, threaded chain replies, and moderation-gated submission. |
| `POST /api/v1/reports` | 10/min | Abuse reporting (`wish`, `kindness`, `memory`); auto-returns content to `pending` at `>= 3` reports. |
| `GET / POST /api/v1/memories`, `GET /api/v1/memories/private/{publicId}`, `GET /api/v1/media/{publicId}` | 60/min · 3/min · 20/min | 2026 recap gallery, server-enforced time-locked capsules, and non-executable media streaming. |

---

## 2. Protected Admin CMS Endpoints (Phase 6 — Implemented)

All `/api/v1/admin/*` endpoints (except `POST /login`) require `auth:sanctum` stateful authentication (`401 UNAUTHENTICATED` for guests; `403 FORBIDDEN` for cross-role unauthorized requests).

| Method & Path | Allowed Roles | Description |
|---|---|---|
| `POST /api/v1/admin/login` | Public (throttled 5 attempts / 60s) | Authenticates active admin (`Argon2id`), regenerates session, logs `admin.login`. |
| `POST /api/v1/admin/logout` | Any active admin | Invalidates session & CSRF token, logs `admin.logout`. |
| `GET /api/v1/admin/me` | Any active admin | Returns admin profile (`public_id`, `role`, `permissions`, no internal `id`). |
| `GET /api/v1/admin/dashboard` | Any active admin | Live counts across letters, gifts, pending moderation queue, reports, and privacy-safe analytics. |
| `GET / POST /api/v1/admin/letters` & `PUT /api/v1/admin/letters/{publicId}` | `editor`, `super_admin` | Lists, creates (`draft`/`in_review`), and edits curated letters; logs every mutation. |
| `POST /api/v1/admin/letters/{publicId}/transition` | `editor`, `super_admin` | Moves letter between `draft`, `in_review`, `published`, `archived`. Publishing strictly requires all 4 editorial checklist booleans (`422 EDITORIAL_CHECKLIST_INCOMPLETE` otherwise). |
| `GET / POST /api/v1/admin/gifts`, `PUT / DELETE /api/v1/admin/gifts/{publicId}` | `editor`, `super_admin` | Full CRUD & active toggle for Mystery Gift Workshop surprises with audit logging. |
| `GET /api/v1/admin/moderation/queue` | `moderator`, `super_admin` | Unified public UGC queue (`wish`, `kindness_message`, `memory`, `resolution`) + open community reports. Strictly excludes all `private` wishes, resolutions, and time capsules. |
| `POST /api/v1/admin/moderation/decide` | `moderator`, `super_admin` | Approves or rejects public UGC, closes linked reports, records before/after + reason in `audit_logs`. |
| `POST /api/v1/admin/reports/{reportId}/resolve` | `moderator`, `super_admin` | Resolves an open report (`keep` or `hide_content`) with immutable audit trail. |
| `GET / PUT /api/v1/admin/world/settings` | `super_admin` only | Updates destination statuses (`available`/`preview`/`coming_soon`), `submissions_enabled`, and countdown target with audit logging. |
| `GET /api/v1/admin/audit-logs` | `super_admin` only | Paginated, filterable, read-only view of immutable `audit_logs`. |
