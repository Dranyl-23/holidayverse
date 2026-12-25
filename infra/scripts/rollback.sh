#!/usr/bin/env bash
# HolidayVerse 2026 — Instant Release Rollback Script
# Usage: ./rollback.sh [optional_release_id]
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/holidayverse}"
SHARED_DIR="${APP_ROOT}/shared"
RELEASES_DIR="${APP_ROOT}/releases"
CURRENT_LINK="${APP_ROOT}/current"
PHP_FPM_SERVICE="${PHP_FPM_SERVICE:-}"

if [[ -z "${PHP_FPM_SERVICE}" ]]; then
  if systemctl list-unit-files --type=service 2>/dev/null | grep -q '^php8\.4-fpm\.service'; then
    PHP_FPM_SERVICE="php8.4-fpm"
  else
    PHP_FPM_SERVICE="php8.3-fpm"
  fi
fi

CURRENT_TARGET=""
if [[ -L "${CURRENT_LINK}" ]]; then
  CURRENT_TARGET="$(basename "$(readlink -f "${CURRENT_LINK}")")"
fi

if [[ -n "${1:-}" ]]; then
  TARGET_ID="$1"
else
  TARGET_ID="$(ls -1t "${RELEASES_DIR}" | grep -v "^${CURRENT_TARGET}$" | head -n 1 || true)"
fi

if [[ -z "${TARGET_ID}" || ! -d "${RELEASES_DIR}/${TARGET_ID}" ]]; then
  echo "ERROR: No valid rollback target release found in ${RELEASES_DIR}." >&2
  exit 1
fi

TARGET_DIR="${RELEASES_DIR}/${TARGET_ID}"
echo "==> Rolling back HolidayVerse from '${CURRENT_TARGET:-none}' -> '${TARGET_ID}'..."

ln -sfn "${TARGET_DIR}" "${CURRENT_LINK}"

pushd "${CURRENT_LINK}/backend" >/dev/null
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan queue:restart || true
popd >/dev/null

sudo systemctl reload "${PHP_FPM_SERVICE}"

APP_HOST="$(grep '^APP_URL=' "${SHARED_DIR}/.env" | head -n1 | sed 's|APP_URL=https\?://||;s|/.*||;s|\r$||')"
HEALTH_URL="${HEALTH_URL:-https://${APP_HOST}/api/v1/health}"

echo "==> Checking health endpoint after rollback (${HEALTH_URL})..."
curl --fail --silent --show-error --max-time 10 \
  --resolve "${APP_HOST}:443:127.0.0.1" \
  "${HEALTH_URL}" | grep -q '"status":"ok"'
echo "==> Rollback to ${TARGET_ID} completed and verified."
echo "NOTE: If the failed release executed a destructive DB migration, restore the pre-deploy backup via restore-drill.sh / mysql."
