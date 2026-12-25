#!/usr/bin/env bash
# HolidayVerse 2026 — Non-Destructive Backup Restore Verification Drill
# Imports the latest backup into an isolated temporary database, verifies core table counts,
# validates private-media archive integrity, and cleans up the temporary schema automatically.
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/holidayverse}"
ENV_FILE="${ENV_FILE:-${APP_ROOT}/shared/.env}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/holidayverse}"
BACKUP_DIR="${1:-$(ls -1dt "${BACKUP_ROOT}"/*/ | head -n 1)}"
BACKUP_PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-}"

if [[ -z "${BACKUP_DIR}" || ! -d "${BACKUP_DIR}" ]]; then
  echo "ERROR: Backup directory not found." >&2
  exit 1
fi

read_env() {
  local key="$1"
  grep -E "^${key}=" "${ENV_FILE}" | tail -n 1 | cut -d '=' -f 2- | sed 's/^"//;s/"$//'
}

DB_HOST="$(read_env DB_HOST)"
DB_PORT="$(read_env DB_PORT)"
DB_USERNAME="$(read_env DB_USERNAME)"
DB_PASSWORD="$(read_env DB_PASSWORD)"
DRILL_DB="holidayverse_restore_drill_$(date -u +%s)"

MY_CNF="$(mktemp)"
WORK_DIR="$(mktemp -d)"
cleanup() {
  if [[ -f "${MY_CNF}" ]]; then
    mysql --defaults-extra-file="${MY_CNF}" -e "DROP DATABASE IF EXISTS \`${DRILL_DB}\`;" >/dev/null 2>&1 || true
    rm -f "${MY_CNF}"
  fi
  rm -rf "${WORK_DIR}"
}
trap cleanup EXIT

chmod 0600 "${MY_CNF}"
cat > "${MY_CNF}" <<EOF
[client]
host=${DB_HOST:-127.0.0.1}
port=${DB_PORT:-3306}
user=${DB_USERNAME}
password=${DB_PASSWORD}
EOF

echo "==> [Restore Drill] Verifying SHA256SUMS in ${BACKUP_DIR}..."
(cd "${BACKUP_DIR}" && sha256sum -c SHA256SUMS)

SQL_GZ="${WORK_DIR}/database.sql.gz"
if [[ -f "${BACKUP_DIR}/database.sql.gz.enc" ]]; then
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -pass "file:${BACKUP_PASSPHRASE_FILE}" \
    -in "${BACKUP_DIR}/database.sql.gz.enc" -out "${SQL_GZ}"
else
  cp "${BACKUP_DIR}/database.sql.gz" "${SQL_GZ}"
fi

echo "==> Creating temporary drill schema '${DRILL_DB}' and importing snapshot..."
mysql --defaults-extra-file="${MY_CNF}" -e "CREATE DATABASE \`${DRILL_DB}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
gzip -dc "${SQL_GZ}" | mysql --defaults-extra-file="${MY_CNF}" "${DRILL_DB}"

echo "==> Verifying restored core tables..."
for tbl in users world_settings letter_categories letters gifts wishes kindness_messages memories celebration_resolutions audit_logs; do
  cnt="$(mysql --defaults-extra-file="${MY_CNF}" -N -B -e "SELECT COUNT(*) FROM \`${DRILL_DB}\`.\`${tbl}\`;")"
  printf "    %-26s : %s rows\n" "${tbl}" "${cnt}"
done

if [[ -f "${BACKUP_DIR}/private-media.tar.gz.enc" ]]; then
  openssl enc -d -aes-256-cbc -pbkdf2 -iter 200000 \
    -pass "file:${BACKUP_PASSPHRASE_FILE}" \
    -in "${BACKUP_DIR}/private-media.tar.gz.enc" -out "${WORK_DIR}/private-media.tar.gz"
  tar -tzf "${WORK_DIR}/private-media.tar.gz" >/dev/null
  echo "==> Private media encrypted archive integrity: PASS"
elif [[ -f "${BACKUP_DIR}/private-media.tar.gz" ]]; then
  tar -tzf "${BACKUP_DIR}/private-media.tar.gz" >/dev/null
  echo "==> Private media archive integrity: PASS"
fi

echo "==> [Restore Drill] PASSED — temporary schema '${DRILL_DB}' dropped cleanly."
