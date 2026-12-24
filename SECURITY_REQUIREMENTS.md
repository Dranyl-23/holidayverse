# HolidayVerse 2026 — Security Requirements & Controls

**Status:** Phases 1–6 Security Controls Implemented & Tested (Full OWASP Release Gate Scheduled in Phase 7)

---

## 1. Authentication, Session & Password Hardening (Phase 6 Implemented)
- **Public Exploration:** Zero mandatory visitor registration or login required to explore any village destination.
- **Admin SPA Authentication:** Laravel Sanctum stateful cookie sessions (`$middleware->statefulApi()`, `GET /sanctum/csrf-cookie`, `X-XSRF-TOKEN` header validation on mutating requests, `HttpOnly`, `SameSite=Lax`, session regeneration on login/logout).
- **Password Hashing:** `Argon2id` configured in [config/hashing.php](file:///d:/Coding%20Files/HolidayVerse/backend/config/hashing.php) (`memory: 65536`, `time: 4`, verified on PHP 8.5.13).
- **Brute-Force Protection:** Per-email+IP login rate limiting (`5` failed attempts / `60s` → `429 RATE_LIMITED`) plus route throttle (`throttle:10,1,admin_login`) and `is_active` account lockout (`403 ACCOUNT_DISABLED`).

## 2. Role-Based Access Control (RBAC) Matrix (Phase 6 Implemented & Verified)
Deny-by-default Laravel Policies (`LetterPolicy`, `GiftPolicy`) and Gates (`access-admin`, `manage-editorial`, `moderate-ugc`, `manage-world-settings`, `view-audit-logs`, `manage-admins`):

| Capability | Guest | `editor` | `moderator` | `super_admin` |
|---|---|---|---|---|
| Public Village & APIs | Allow | Allow | Allow | Allow |
| Admin Sign-In / Dashboard | `401` | Allow | Allow | Allow |
| Letters Editorial CMS & Gifts CRUD | `401` | Allow | `403` | Allow |
| Public UGC Moderation & Report Resolution | `401` | `403` | Allow | Allow |
| World Settings & Immutable Audit Logs | `401` | `403` | `403` | Allow |

## 3. Privacy, Moderation & Upload Protections (Phases 4–6 Implemented)
- **Zero Sequential ID Exposure:** All public and admin API resources identify records strictly by 26-char Crockford Base32 ULID `public_id`.
- **Private Content Isolation:** Private wishes, private resolutions, and private time capsules require a one-time 256-bit `X-Private-Token` (stored as SHA-256, verified via `hash_equals`), remain hidden even from moderators in `/api/v1/admin/moderation/queue`, and future time capsules omit `body` (`null`) until server `unlock_at` passes.
- **XSS Prevention:** All UGC is stripped of HTML tags server-side (`SubmitterHashService::sanitizePlainText`) and rendered exclusively via escaped Vue text interpolation (`{{ }}`, never `v-html`).
- **Fail-Closed Upload Sanitization:** `MediaSanitizerService` enforces 5 MB limit, `finfo` magic-byte JPEG/PNG/WebP allowlist (blocks SVG/PHP), GD re-encode EXIF stripping, private non-executable storage, and refuses uploads with `503` when PHP `gd` is absent.
- **Immutable Audit Trail & Retention:** `AuditLog` throws `LogicException` on any update/delete attempt; scheduled `php artisan holidayverse:prune-retention` daily cleans expired rejected UGC (30d), resolved reports (90d), analytics (180d), and orphaned private media.

## 4. Bundle Isolation & Security Headers
- **Admin Code-Splitting:** `/admin/*` loads exclusively via dynamic `import('@/features/admin/AdminShellView.vue')`, verified so public visitors download zero admin CMS bundles.
- **HTTP Headers:** `SecurityHeadersMiddleware` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`. Production CSP & HSTS are configured in [infra/nginx/holidayverse.conf.example](file:///d:/Coding%20Files/HolidayVerse/infra/nginx/holidayverse.conf.example) and verified in Phases 7–8.
