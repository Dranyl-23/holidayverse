# HolidayVerse 2026 — Production Deployment & Operations Guide

**Document Type:** Phase 8 Production Deployment, Backup, Monitoring & Rollback Runbook  
**Status:** Production Deployment Package Ready & Locally Verified (Dec 25, 2026); Live VPS Cutover Executes When Target Server & Domain Are Provisioned  
**Governing Standard:** [SKILL.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/SKILL.md) & [references/deployment.md](file:///d:/Coding%20Files/HolidayVerse/.agents/skills/holidayverse-engineering/references/deployment.md)

---

## 1. Deployment Artifacts Included in Repository

| File | Purpose | Verification Status |
| :--- | :--- | :--- |
| [backend/.env.production.example](file:///d:/Coding%20Files/HolidayVerse/backend/.env.production.example) | Hardened production `.env` template (`APP_DEBUG=false`, `SESSION_SECURE_COOKIE=true`, `LOG_CHANNEL=json_daily`, `TRUSTED_PROXIES=127.0.0.1,::1`, Argon2id) | Verified (`config:cache` & `route:cache` pass) |
| [infra/nginx/holidayverse.conf](file:///d:/Coding%20Files/HolidayVerse/infra/nginx/holidayverse.conf) | Production Nginx vhost (TLS 1.2/1.3, HTTP→HTTPS 301, `.wasm`/`.glb`/`.gltf`/`.ktx2` MIME types, Gzip, rate-limit backstop, `location = /index.php { internal; }`, `/storage/` & dotfile blocks) | Authored (LF verified; run `nginx -t` on target VPS) |
| [infra/nginx/snippets/security-headers.conf](file:///d:/Coding%20Files/HolidayVerse/infra/nginx/snippets/security-headers.conf) | Reusable OWASP header snippet (HSTS, `nosniff`, `DENY`, `CORP: same-origin`, CSP with `'wasm-unsafe-eval'`) included across `Cache-Control` locations | Authored (LF verified) |
| [infra/php/holidayverse-fpm.ini](file:///d:/Coding%20Files/HolidayVerse/infra/php/holidayverse-fpm.ini) | Production PHP-FPM hardening (`expose_php=Off`, `display_errors=Off`, `upload_max_filesize=6M`, OPcache tuned for atomic releases) | Authored (LF verified) |
| [infra/supervisor/holidayverse-worker.conf](file:///d:/Coding%20Files/HolidayVerse/infra/supervisor/holidayverse-worker.conf) | Supervisor daemon pool for `php artisan queue:work` | Authored (LF verified) |
| [infra/cron/holidayverse-scheduler](file:///d:/Coding%20Files/HolidayVerse/infra/cron/holidayverse-scheduler) | 1-minute Laravel scheduler (`holidayverse:prune-retention` daily 03:30 `Asia/Manila`) + daily 02:30 `Asia/Manila` backup job | Authored (LF verified) |
| [infra/scripts/deploy.sh](file:///d:/Coding%20Files/HolidayVerse/infra/scripts/deploy.sh) | Atomic symlink release deployment with pre-deploy backup, PHP extension check (`gd`/`intl`), migrations, caching, reload, health probe & auto-rollback trap | `bash -n` PASSED (LF verified) |
| [infra/scripts/rollback.sh](file:///d:/Coding%20Files/HolidayVerse/infra/scripts/rollback.sh) | Instant previous-release symlink rollback + PHP-FPM/queue reload + health check | `bash -n` PASSED (LF verified) |
| [infra/scripts/backup.sh](file:///d:/Coding%20Files/HolidayVerse/infra/scripts/backup.sh) | Atomic `mysqldump --single-transaction` + `storage/app/private` archive, optional AES-256 encryption, `SHA256SUMS`, optional `rclone` off-host sync, retention pruning | `bash -n` PASSED (LF verified) |
| [infra/scripts/restore-drill.sh](file:///d:/Coding%20Files/HolidayVerse/infra/scripts/restore-drill.sh) | Non-destructive checksum + decrypt + isolated temporary-schema restore & table count verification | `bash -n` PASSED + local MariaDB parity drill PASSED (Section 6) |
| [infra/scripts/smoke-check.sh](file:///d:/Coding%20Files/HolidayVerse/infra/scripts/smoke-check.sh) | Automated live HTTPS, HSTS/CSP, API health/time/categories, `/admin` `401`, `/.env` & `/storage/` block, and SVG/manifest verifier | `bash -n` PASSED (LF verified) |

---

## 2. Target Linux VPS Prerequisites (Ubuntu 24.04 LTS Recommended)

1. **System Packages:**
   - Nginx (`>= 1.24`), Certbot (`python3-certbot-nginx`), Supervisor, `curl`, `git`, `openssl`, `gzip`, `rclone` (for off-host backups).
   - **Node.js `22 LTS`** (for frontend builds) and **Composer `>= 2.7`**.
   - **PHP `8.4-fpm` & CLI** with mandatory extensions:
     ```bash
     sudo apt install -y php8.4-fpm php8.4-cli php8.4-mysql php8.4-mbstring \
       php8.4-xml php8.4-curl php8.4-zip php8.4-gd php8.4-intl php8.4-bcmath
     php -m | grep -iE 'pdo_mysql|gd|intl|fileinfo|exif|mbstring|openssl'
     ```
     *(Enabling `php8.4-gd` resolves `TD-03` on production and activates EXIF-stripped Memory Lane photo uploads automatically.)*
   - **MySQL `8.0`** listening strictly on `127.0.0.1:3306` (never exposed publicly on `0.0.0.0`).

2. **Least-Privilege MySQL 8.0 Database & User:**
   ```sql
   CREATE DATABASE holidayverse_prod CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE USER 'holidayverse_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_STRONG_32CHAR_SECRET';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
     ON holidayverse_prod.* TO 'holidayverse_app'@'127.0.0.1';
   FLUSH PRIVILEGES;
   ```
   *(Never use `root` in production `.env`.)*

3. **Directory Layout & Permissions:**
   ```bash
   sudo mkdir -p /var/www/holidayverse/{releases,shared/storage/app/private/memories} \
                 /var/www/certbot /var/log/holidayverse /var/backups/holidayverse
   sudo chown -R deploy:www-data /var/www/holidayverse
   sudo chown -R www-data:www-data /var/www/holidayverse/shared/storage /var/log/holidayverse
   sudo chmod 0750 /var/www/holidayverse/shared/storage /var/www/holidayverse/shared/storage/app/private
   sudo chmod 0700 /var/backups/holidayverse
   ```

---

## 3. Secrets, Environment & Initial Provisioning

1. Copy `backend/.env.production.example` to `/var/www/holidayverse/shared/.env` (`chmod 0640`, `chown deploy:www-data`).
2. Replace `holidayverse.example.com` across `APP_URL`, `SANCTUM_STATEFUL_DOMAINS`, `SESSION_DOMAIN`, and `MAIL_FROM_ADDRESS`.
3. Set `DB_PASSWORD` to the dedicated least-privilege MySQL password and generate `APP_KEY` on the server via `php artisan key:generate --force`.
4. **Provision Production Admin Accounts Safely:**
   - Do **NOT** seed the local development password (`HolidayVerse2026!Dev`) in production.
   - Run production content seeders only (`WorldSettingsSeeder`, `LettersSeeder`, `Phase5DestinationsSeeder`), then create real team `super_admin` / `moderator` / `editor` accounts via `php artisan tinker` using strong unique credentials (hashed with Argon2id).

---

## 4. Nginx, TLS 1.3, PHP-FPM, Supervisor & Cron Installation

```bash
# 1. Install OWASP security header snippet & Nginx vhost
sudo cp infra/nginx/snippets/security-headers.conf /etc/nginx/snippets/holidayverse-security-headers.conf
sudo cp infra/nginx/holidayverse.conf /etc/nginx/sites-available/holidayverse.conf
sudo sed -i 's/holidayverse\.example\.com/YOUR_REAL_DOMAIN/g' /etc/nginx/sites-available/holidayverse.conf
sudo ln -sf /etc/nginx/sites-available/holidayverse.conf /etc/nginx/sites-enabled/holidayverse.conf
sudo rm -f /etc/nginx/sites-enabled/default

# 2. Obtain Let's Encrypt TLS certificate & verify Nginx config
sudo certbot certonly --webroot -w /var/www/certbot -d YOUR_REAL_DOMAIN
sudo nginx -t && sudo systemctl reload nginx

# 3. Install PHP-FPM overrides, Supervisor queue workers & Cron schedule
sudo cp infra/php/holidayverse-fpm.ini /etc/php/8.4/fpm/conf.d/99-holidayverse.ini
sudo systemctl reload php8.4-fpm

sudo cp infra/supervisor/holidayverse-worker.conf /etc/supervisor/conf.d/holidayverse-worker.conf
sudo supervisorctl reread && sudo supervisorctl update && sudo supervisorctl status

sudo cp infra/cron/holidayverse-scheduler /etc/cron.d/holidayverse
sudo chmod 0644 /etc/cron.d/holidayverse
```

---

## 5. Standard Release Deployment & Instant Rollback

### Deploy a New Release
```bash
chmod +x /var/www/holidayverse/current/infra/scripts/*.sh
sudo -u deploy /var/www/holidayverse/current/infra/scripts/deploy.sh main
```
`deploy.sh` performs: pre-deploy backup → PHP extension check → clean shallow checkout → link `shared/.env` & `shared/storage` → `npm ci && npm run build` → `composer install --no-dev --optimize-autoloader` → `php artisan migrate --force` → config/route/view/event cache → atomic `current` symlink swap → `php8.4-fpm` & queue reload → `/api/v1/health` verification (automatically reverting the symlink if health fails).

### Instant Rollback Runbook
If a release exhibits unexpected errors or regressions:
```bash
sudo -u deploy /var/www/holidayverse/current/infra/scripts/rollback.sh
# Or target an explicit previous release ID:
sudo -u deploy /var/www/holidayverse/current/infra/scripts/rollback.sh 20261225T140000Z
```
If the failed release applied an irreversible schema change, immediately restore the pre-deploy snapshot created in `/var/backups/holidayverse/` before reopening write traffic.

---

## 6. Automated Backups & Verified Restore Drill Evidence

- **Production Schedule:** Daily at **02:30 `Asia/Manila` (`18:30 UTC`)** via `infra/cron/holidayverse-scheduler` running `infra/scripts/backup.sh`.
- **Encryption & Off-Host Replication:** Point `BACKUP_PASSPHRASE_FILE` to a `root`-only `0400` passphrase file for AES-256-CBC (PBKDF2 200k iterations) encryption, and configure `BACKUP_OFFHOST_TARGET` (e.g., `rclone` Cloudflare R2 / S3 bucket) so backups survive host failure.
- **Executed Local Restore Drill Evidence (Verified Dec 25, 2026 against local MariaDB `holidayverse`):**
  - Exported atomic dump via `mysqldump --single-transaction --routines --triggers` (`64,181` bytes, SHA-256 `1988b55916872667f4580e93614aaa1aa49f73bae476846c1a72f8b2b05374e6`).
  - Restored cleanly into isolated temporary schema `holidayverse_restore_drill` and verified **100% row-count parity across all 10 core tables**:
    `users (3)`, `world_settings (6)`, `letter_categories (8)`, `letters (24)`, `gifts (12)`, `wishes (8)`, `kindness_messages (6)`, `memories (5)`, `celebration_resolutions (5)`, `audit_logs (9)`.
  - Dropped temporary schema cleanly.
- **VPS Pre-Launch Mandate:** Re-run `sudo /var/www/holidayverse/current/infra/scripts/restore-drill.sh` on the live VPS after provisioning to confirm MySQL 8.0 + encrypted media tarball restoration in production.

---

## 7. Logging, Health Checks & Monitoring

- **Structured Application Logs:** `LOG_CHANNEL=json_daily` writes 30-day rotated JSON logs to `/var/www/holidayverse/shared/storage/logs/holidayverse.json.log` with zero raw IP addresses or visitor PII.
- **Uptime & Alerting:** Poll `GET https://YOUR_REAL_DOMAIN/api/v1/health` every 60 seconds (alerts on HTTP `!= 200` or `"database" != "connected"`).
- **Host Alerts:** Configure disk-usage (`>= 80%`), memory (`>= 85%`), PHP-FPM service health, and Nginx `5xx` error-rate alerts on `/var/log/nginx/holidayverse.error.log`.

---

## 8. Post-Deployment Live Verification Checklist (Execute Immediately After Cutover)

1. Run automated security & API smoke check:
   ```bash
   ./infra/scripts/smoke-check.sh https://YOUR_REAL_DOMAIN
   ```
2. Verify live visitor exploration on **real desktop GPU** (`>= 60 FPS` on Balanced/Best) and **physical iOS Safari + Android Chrome** (`>= 30 FPS`, mobile auto-landscape fullscreen, virtual joystick & touch look, 0 console errors).
3. Verify live **Letters You Needed**: open Letter House → open real DB letter → copy/share `/letters/{publicId}` in an incognito window.
4. Verify live **Moderation & Privacy**: submit a public wish → verify it stays hidden until approved by moderator in `/admin`; submit a Memory Lane photo on production PHP-FPM (`gd` active) → verify EXIF GPS metadata is stripped from `/api/v1/media/{publicId}`.
5. Verify **New Year's Observatory** countdown matches authoritative `Asia/Manila` (`UTC+8`) even if device clock is offset by 1 hour.
6. Inspect `/var/log/nginx/holidayverse.error.log`, `holidayverse.json.log`, and `supervisorctl status` for zero fatal errors.
7. Run `infra/scripts/backup.sh` and `infra/scripts/restore-drill.sh` on the VPS and record off-host sync confirmation.
