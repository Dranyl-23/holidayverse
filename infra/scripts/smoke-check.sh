#!/usr/bin/env bash
# HolidayVerse 2026 — Live Production Post-Deployment Smoke & Security Check
# Usage: ./smoke-check.sh https://holidayverse.example.com
set -euo pipefail

BASE_URL="${1:?Usage: $0 https://your-domain.example.com}"
BASE_URL="${BASE_URL%/}"
HTTP_URL="${BASE_URL/https:\/\//http:\/\/}"

pass() { printf "  [PASS] %s\n" "$1"; }
fail() { printf "  [FAIL] %s\n" "$1" >&2; exit 1; }

echo "==> HolidayVerse Production Smoke Verification: ${BASE_URL}"

# 1. HTTP -> HTTPS redirect
if [[ "${BASE_URL}" == https://* ]]; then
  code="$(curl -s -o /dev/null -w '%{http_code}' "${HTTP_URL}/")"
  [[ "${code}" == "301" || "${code}" == "308" ]] && pass "HTTP->HTTPS redirect (${code})" || fail "Expected 301/308 redirect on HTTP, got ${code}"
fi

# 2. Landing page security headers & CSP wasm-unsafe-eval
headers="$(curl -fsSI "${BASE_URL}/")"
echo "${headers}" | grep -qi "^strict-transport-security:" && pass "HSTS header present" || fail "Missing HSTS header"
echo "${headers}" | grep -qi "^x-content-type-options:.*nosniff" && pass "X-Content-Type-Options: nosniff" || fail "Missing nosniff"
echo "${headers}" | grep -qi "^x-frame-options:.*deny" && pass "X-Frame-Options: DENY" || fail "Missing X-Frame-Options"
echo "${headers}" | grep -qi "^content-security-policy:.*wasm-unsafe-eval" && pass "CSP allows WebAssembly (wasm-unsafe-eval)" || fail "CSP missing wasm-unsafe-eval"

# 3. API health, world config, letters categories, authoritative Manila time
curl -fsS "${BASE_URL}/api/v1/health" | grep -q '"database":"connected"' && pass "/api/v1/health connected" || fail "/api/v1/health failed"
curl -fsS "${BASE_URL}/api/v1/world/config" | grep -q '"letter-house"' && pass "/api/v1/world/config loaded" || fail "/api/v1/world/config failed"
curl -fsS "${BASE_URL}/api/v1/letters/categories" | grep -q '"for-the-tired"' && pass "/api/v1/letters/categories active" || fail "/api/v1/letters/categories failed"

time_headers="$(curl -fsSI "${BASE_URL}/api/v1/celebrations/time")"
echo "${time_headers}" | grep -qi "^cache-control:.*no-store" && pass "/api/v1/celebrations/time no-store" || fail "Time endpoint missing no-store"

# 4. Protected Admin route rejects unauthenticated access with 401 & no-store
admin_code="$(curl -s -o /dev/null -w '%{http_code}' "${BASE_URL}/api/v1/admin/me")"
[[ "${admin_code}" == "401" ]] && pass "/api/v1/admin/me rejects guests (401)" || fail "Expected 401 on /api/v1/admin/me, got ${admin_code}"

# 5. Sensitive path blocks (.env & /storage/)
env_code="$(curl -s -o /dev/null -w '%{http_code}' "${BASE_URL}/.env")"
[[ "${env_code}" == "403" || "${env_code}" == "404" ]] && pass "/.env blocked (${env_code})" || fail "/.env exposed (${env_code})"

storage_code="$(curl -s -o /dev/null -w '%{http_code}' "${BASE_URL}/storage/")"
[[ "${storage_code}" == "403" || "${storage_code}" == "404" ]] && pass "/storage/ blocked (${storage_code})" || fail "/storage/ exposed (${storage_code})"

# 6. Brand icon, OG social preview card & manifest delivery
curl -fsSI "${BASE_URL}/favicon.svg" | grep -qi "image/svg+xml" && pass "/favicon.svg served as image/svg+xml" || fail "/favicon.svg MIME mismatch"
curl -fsSI "${BASE_URL}/og-card.png" | grep -qi "image/png" && pass "/og-card.png served as image/png" || fail "/og-card.png MIME mismatch"
curl -fsSI "${BASE_URL}/site.webmanifest" | grep -qi "200" && pass "/site.webmanifest reachable" || fail "/site.webmanifest failed"

echo "==> All automated production smoke checks PASSED."
