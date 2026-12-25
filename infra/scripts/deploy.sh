#!/usr/bin/env bash
# HolidayVerse 2026 — Atomic Symlink Production Deployment Script
# Usage: sudo -u deploy ./deploy.sh [git_ref]
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/holidayverse}"
REPO_URL="${REPO_URL:-https://github.com/Dranyl-23/holidayverse.git}"
GIT_REF="${1:-main}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
HEALTH_URL="${HEALTH_URL:-http://127.0.0.1/api/v1/health}"
PHP_FPM_SERVICE="${PHP_FPM_SERVICE:-php8.4-fpm}"

SHARED_DIR="${APP_ROOT}/shared"
RELEASES_DIR="${APP_ROOT}/releases"
CURRENT_LINK="${APP_ROOT}/current"
RELEASE_ID="$(date -u +%Y%m%dT%H%M%SZ)"
RELEASE_DIR="${RELEASES_DIR}/${RELEASE_ID}"
PREVIOUS_RELEASE=""

if [[ -L "${CURRENT_LINK}" ]]; then
  PREVIOUS_RELEASE="$(readlink -f "${CURRENT_LINK}")"
fi

echo "==> [HolidayVerse Deploy] Release ${RELEASE_ID} (ref: ${GIT_REF})"

if [[ ! -f "${SHARED_DIR}/.env" ]]; then
  echo "ERROR: ${SHARED_DIR}/.env does not exist. Provision production secrets before deploying." >&2
  exit 1
fi

# 1. Pre-deploy backup snapshot (mandatory before schema migrations)
if [[ -x "${CURRENT_LINK}/infra/scripts/backup.sh" ]]; then
  echo "==> Running pre-deploy database & media backup..."
  "${CURRENT_LINK}/infra/scripts/backup.sh"
fi

# 2. Verify required production PHP extensions (including GD for Memory Lane EXIF stripping)
for ext in pdo_mysql mbstring openssl fileinfo exif gd intl; do
  if ! php -m | grep -qi "^${ext}$"; then
    echo "ERROR: Required PHP extension '${ext}' is not enabled." >&2
    exit 1
  fi
done

mkdir -p "${RELEASES_DIR}" "${SHARED_DIR}/storage/app/private/memories" \
  "${SHARED_DIR}/storage/framework/cache/data" \
  "${SHARED_DIR}/storage/framework/sessions" \
  "${SHARED_DIR}/storage/framework/views" \
  "${SHARED_DIR}/storage/logs"

echo "==> Checking out ${GIT_REF} into ${RELEASE_DIR}..."
git clone --depth 1 --branch "${GIT_REF}" "${REPO_URL}" "${RELEASE_DIR}"

# 3. Link persistent shared .env and non-executable storage
ln -sfn "${SHARED_DIR}/.env" "${RELEASE_DIR}/backend/.env"
rm -rf "${RELEASE_DIR}/backend/storage"
ln -sfn "${SHARED_DIR}/storage" "${RELEASE_DIR}/backend/storage"

# 4. Build frontend SPA production bundle
echo "==> Building frontend production assets..."
pushd "${RELEASE_DIR}/frontend" >/dev/null
npm ci --no-audit --no-fund
npm run build
popd >/dev/null

# 5. Install backend production dependencies & run migrations safely
echo "==> Installing backend Composer dependencies & running migrations..."
pushd "${RELEASE_DIR}/backend" >/dev/null
composer install --no-dev --optimize-autoloader --no-interaction --prefer-dist
php artisan migrate --force --no-interaction
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache
popd >/dev/null

# 6. Enforce hardened filesystem permissions (storage writable by www-data, never world-readable)
chmod 0640 "${SHARED_DIR}/.env"
chmod -R u=rwX,g=rwX,o= "${SHARED_DIR}/storage" "${RELEASE_DIR}/backend/bootstrap/cache"

# 7. Atomic symlink swap with automatic rollback on failed health probe
rollback_on_error() {
  echo "ERROR: Release ${RELEASE_ID} failed verification!" >&2
  if [[ -n "${PREVIOUS_RELEASE}" && -d "${PREVIOUS_RELEASE}" ]]; then
    echo "==> Automatically rolling back current symlink to ${PREVIOUS_RELEASE}..." >&2
    ln -sfn "${PREVIOUS_RELEASE}" "${CURRENT_LINK}"
    sudo systemctl reload "${PHP_FPM_SERVICE}" || true
  fi
  exit 1
}
trap rollback_on_error ERR

echo "==> Swapping atomic release symlink..."
ln -sfn "${RELEASE_DIR}" "${CURRENT_LINK}"

sudo systemctl reload "${PHP_FPM_SERVICE}"
php "${CURRENT_LINK}/backend/artisan" queue:restart || true

echo "==> Verifying live health endpoint (${HEALTH_URL})..."
curl --fail --silent --show-error --max-time 10 -H "Host: $(grep '^APP_URL=' "${SHARED_DIR}/.env" | sed 's|APP_URL=https\?://||;s|/.*||')" "${HEALTH_URL}" | grep -q '"status":"ok"'

trap - ERR

# 8. Prune old releases beyond KEEP_RELEASES
echo "==> Retaining latest ${KEEP_RELEASES} releases..."
mapfile -t OLD_RELEASES < <(ls -1dt "${RELEASES_DIR}"/*/ | tail -n "+$((KEEP_RELEASES + 1))")
for old in "${OLD_RELEASES[@]}"; do
  rm -rf "${old}"
done

echo "==> [HolidayVerse Deploy] Release ${RELEASE_ID} LIVE and healthy."
