# HolidayVerse 2026 — Security Requirements, OWASP Audit & Release Gate

**Status:** Phase 7 OWASP Security Gate Verified (December 25, 2026) — **0 Unresolved Critical or High Vulnerabilities**  
**Governing Standard:** [SKILL.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/SKILL.md) & [references/security.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/references/security.md)

---

## 1. Dependency Vulnerability Audit (Verified Dec 25, 2026)

| Ecosystem | Command | Critical | High | Moderate | Low | Disposition |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Backend (Composer)** | `composer audit` | `0` | `0` | `0` | `0` | **PASS** — 0 advisories, 0 abandoned packages |
| **Frontend Production (`npm`)** | `npm audit --omit=dev` | `0` | `0` | `0` | `0` | **PASS** — 0 vulnerabilities across 77 production packages |
| **Frontend Dev (`npm`)** | `npm audit` | `0` | `0` | `5` | `0` | **Accepted (Dev-Only)** — All 5 moderate advisories stem strictly from `@vue/test-utils@2.6.0` → `js-beautify` → `editorconfig`/`glob` → `minimatch` (test runner only; zero bytes bundled into `frontend/dist/`). Monitor upstream `@vue/test-utils` patch release. |

---

## 2. OWASP Top 10 & API Security Verification Checklist

| OWASP Control Area | HolidayVerse 2026 Implementation | Phase 7 Verification Evidence | Status |
| :--- | :--- | :--- | :---: |
| **A01 — Broken Access Control / IDOR** | Deny-by-default Laravel Policies (`LetterPolicy`, `GiftPolicy`) & Gates (`access-admin`, `manage-editorial`, `moderate-ugc`, `manage-world-settings`, `view-audit-logs`); 26-char ULID `public_id`s (zero sequential IDs exposed); 256-bit random `X-Private-Token` hashed via SHA-256 + `hash_equals`; private wishes/capsules excluded from public feeds & admin moderation queue; server-enforced time-capsule `unlock_at`. | `AdminCmsAndRbacTest` (all 10 `/admin/*` endpoints `401` guest, cross-role `403`); `Phase5DestinationsApiTest` (`403` wrong/missing private token, locked capsule `body: null`). | **PASS** |
| **A02 — Cryptographic Failures & Secrets** | Argon2id password hashing (`memory: 65536`, `time: 4`), SHA-256 private token digests, daily salted HMAC-SHA256 `submitter_hash`/`ip_hash`, `.env` blocked by `.gitignore`, zero secrets in frontend bundle. | Verified `config/hashing.php`, `SubmitterHashService`, `PrivateAccessTokenService`, `.gitignore`. | **PASS** |
| **A03 — Injection & XSS** | Eloquent parameterized queries everywhere (static grep verified 0 raw SQL interpolation, 0 `{!! !!}` Blade sinks, 0 `v-html`/`innerHTML`/`eval` sinks across `frontend/src`); server-side HTML stripping (`SubmitterHashService::sanitizePlainText`). | Static sink scan + `Phase7SecurityHardeningTest::test_pagination_limits_and_sql_injection_filter_inputs_are_bounded_and_safe` + `Phase5DestinationsApiTest` (`<script>` stripped). | **PASS** |
| **A04 — Insecure Design / Business Logic Abuse** | Server forces `moderation_status = 'pending'` on all public UGC and ignores client approval/role fields; `ReportController` deduplicates open reports per `(reportable_type, reportable_id, reporter_hash)` so 1 actor cannot self-trigger the 3-report auto-hide threshold; 4-point editorial checklist required before publishing letters; global `submissions_enabled` kill switch. | `Phase5DestinationsApiTest` (duplicate-report idempotency + 3 distinct reporters auto-hide) + `Phase7SecurityHardeningTest` (mass-assignment rejection). | **PASS** |
| **A05 — Security Misconfiguration & Headers** | `SecurityHeadersMiddleware` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `X-Permitted-Cross-Domain-Policies: none`, `Cross-Origin-Resource-Policy: same-origin`, and strict `Cache-Control: no-store, no-cache, must-revalidate, private` + `Pragma: no-cache` on `/api/v1/admin/*`, `/api/v1/wishes/private/*`, and `/api/v1/memories/private/*`. | `Phase7SecurityHardeningTest::test_owasp_security_headers_and_no_store_on_sensitive_routes`. Production HTTPS/HSTS/CSP verified in Phase 8 Nginx deployment. | **PASS** |
| **A07 — Auth & Session Security** | Sanctum SPA stateful cookies (`HttpOnly`, `SameSite=Lax`, JSON session serialization, `X-XSRF-TOKEN` CSRF protection), session regeneration on login/logout, per-email+IP brute-force lockout (`5` failures / `60s` → `429`), `is_active` account disable check (`403`). | `AdminCmsAndRbacTest::test_admin_login_enforces_credentials_disabled_state_and_rate_limiting`. | **PASS** |
| **A08 — File Upload Integrity (Memory Lane)** | `MediaSanitizerService` enforces 5 MB cap, `finfo` magic-byte allowlist (`image/jpeg`, `image/png`, `image/webp` only; rejects `.svg` & PHP polyglots), GD re-encoding to strip EXIF/GPS metadata, private non-executable `storage/app/private/memories/` storage, authorized streaming with `nosniff`, and fail-closed `503` whenever PHP `gd` is absent. | `Phase5DestinationsApiTest` (SVG rejection) + `Phase7SecurityHardeningTest` (`.php` disguised as `.jpg` & `> 5 MB` rejection). Local `gd` extension remains tracked under `TD-03` (safe fail-closed). | **PASS** (Fail-Closed Locally) |
| **A09 — Logging, Audit & Data Retention** | Immutable `AuditLog` model (`LogicException` blocks update/delete) records every admin mutation; scheduled daily `php artisan holidayverse:prune-retention` removes aged rejected UGC (30d), resolved reports (90d), analytics (180d), and orphaned private media. | `AdminCmsAndRbacTest` (audit immutability & retention command verification). | **PASS** |
| **API4 — Unrestricted Resource Consumption** | Global API throttle (`60/min`) + isolated write buckets (`wishes: 5/min`, `kindness: 5/min`, `memories: 3/min`, `resolutions: 5/min`, `reports: 10/min`, `admin_login: 10/min`) + hard server pagination caps (`wishes <= 36`, `kindness <= 30`, `memories <= 24`, `resolutions <= 30`, `audit-logs <= 50`). | `Phase7SecurityHardeningTest::test_pagination_limits_and_sql_injection_filter_inputs_are_bounded_and_safe`. | **PASS** |

---

## 3. Accessibility & Privacy Compliance Summary

- **Zero Mandatory Registration:** All 8 village destinations and *Letters You Needed* work cleanly without accounts.
- **WCAG 2.1 AA Typography Contrast (Phase 7 Upgraded):** `--hv-ink-muted` (`#595959`, `6.48:1` on Cream `#F8F5F1`) and `--hv-ink-subtle` (`#666666`, `5.28:1` on Cream `#F8F5F1`) meet WCAG AA for normal body text; primary evergreen `#006034` on cream achieves `7.1:1+`.
- **Keyboard & Motion Access:** Visible `.hv-skip-link` ("Skip to interactive village") focuses on first Tab, all interactive controls honor `:focus-visible` and `44px` minimum touch targets, `prefers-reduced-motion` disables marquee, 3D float/candle flicker, and envelope motion, and the 2D Village Map provides complete parity without WebGL.
- **Admin Bundle Isolation:** Confirmed via live network inspection on `/` (`0` `AdminShellView` chunks requested).
