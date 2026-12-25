#!/usr/bin/env bash
# HolidayVerse 2026 — Encrypted Daily MySQL + Private Media Backup Script
# Never passes DB passwords on command-line arguments (uses temporary 0600 defaults file).
set -euo pipefail

APP_ROOT="${APP_ROOT:-/var/www/holidayverse}"
ENV_FILE="${ENV_FILE:-${APP_ROOT}/shared/.env}"
STORAGE_PRIVATE_DIR="${STORAGE_PRIVATE_DIR:-${APP_ROOT}/shared/storage/app/private}"
BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/holidayverse}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-}"
BACKUP_OFFHOST_TARGET="${BACKUP_OFFHOST_TARGET:-}"

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST_DIR="${BACKUP_ROOT}/${TIMESTAMP}"
mkdir -p "${DEST_DIR}"
chmod 0700 "${BACKUP_ROOT}" "${DEST_DIR}"

read_env() {
  local key="$1"
  grep -E "^${key}=" "${ENV_FILE}" | tail -n 1 | cut -d '=' -f 2- | sed 's/^"//;s/"$//'
}

DB_HOST="$(read_env DB_HOST)"
DB_PORT="$(read_env DB_PORT)"
DB_DATABASE="$(read_env DB_DATABASE)"
DB_USERNAME="$(read_env DB_USERNAME)"
DB_PASSWORD="$(read_env DB_PASSWORD)"

MY_CNF="$(mktemp)"
trap 'rm -f "${MY_CNF}"' EXIT
chmod 0600 "${MY_CNF}"
cat > "${MY_CNF}" <<EOF
[client]
host=${DB_HOST:-127.0.0.1}
port=${DB_PORT:-3306}
user=${DB_USERNAME}
password=${DB_PASSWORD}
EOF

echo "==> [HolidayVerse Backup] ${TIMESTAMP} — dumping database '${DB_DATABASE}'..."
DB_ARCHIVE="${DEST_DIR}/database.sql.gz"
mysqldump --defaults-extra-file="${MY_CNF}" \
  --single-transaction \
  --no-tablespaces \
  --quick \
  --routines \
  --triggers \
  --default-character-set=utf8mb4 \
  "${DB_DATABASE}" | gzip -9 > "${DB_ARCHIVE}"
chmod 0600 "${DB_ARCHIVE}"

MEDIA_ARCHIVE="${DEST_DIR}/private-media.tar.gz"
if [[ -d "${STORAGE_PRIVATE_DIR}" ]]; then
  echo "==> Archiving private media directory (${STORAGE_PRIVATE_DIR})..."
  tar -czf "${MEDIA_ARCHIVE}" -C "${STORAGE_PRIVATE_DIR}" .
  chmod 0600 "${MEDIA_ARCHIVE}"
fi

# Optional at-rest AES-256 encryption before off-host upload
if [[ -n "${BACKUP_PASSPHRASE_FILE}" && -f "${BACKUP_PASSPHRASE_FILE}" ]]; then
  echo "==> Encrypting archives with AES-256-CBC (PBKDF2)..."
  for file in "${DEST_DIR}"/*.gz; do
    [[ -f "${file}" ]] || continue
    openssl enc -aes-256-cbc -pbkdf2 -iter 200000 -salt \
      -pass "file:${BACKUP_PASSPHRASE_FILE}" \
      -in "${file}" -out "${file}.enc"
    chmod 0600 "${file}.enc"
    rm -f "${file}"
  done
fi

pushd "${DEST_DIR}" >/dev/null
sha256sum * > SHA256SUMS
chmod 0600 SHA256SUMS
popd >/dev/null

# Optional off-host replication (e.g., rclone S3/R2/Backblaze target)
if [[ -n "${BACKUP_OFFHOST_TARGET}" ]] && command -v rclone >/dev/null 2>&1; then
  echo "==> Syncing backup to off-host target ${BACKUP_OFFHOST_TARGET}/${TIMESTAMP}..."
  rclone copy "${DEST_DIR}" "${BACKUP_OFFHOST_TARGET}/${TIMESTAMP}" --checksum
fi

# Prune expired local backups
find "${BACKUP_ROOT}" -mindepth 1 -maxdepth 1 -type d -mtime "+${RETENTION_DAYS}" -exec rm -rf {} +

echo "==> Backup completed successfully at ${DEST_DIR}."
