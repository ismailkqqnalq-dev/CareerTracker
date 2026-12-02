#!/usr/bin/env bash
# Şifreli günlük PostgreSQL yedeği. Kurulum: docs/production-preparation.md
set -euo pipefail
umask 077

: "${AGE_RECIPIENT:?Set the backup public recipient}"
ENV_FILE="${ENV_FILE:-/secure/careertracker.env}"
BACKUP_DIR="${BACKUP_DIR:-/secure/backups}"
BACKUP_KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
[[ "$BACKUP_KEEP_DAYS" =~ ^[1-9][0-9]*$ ]] || { echo "BACKUP_KEEP_DAYS must be a positive integer" >&2; exit 2; }
compose_file="$(cd "$(dirname "$0")" && pwd)/compose.production.yml"

mkdir -p "$BACKUP_DIR"
exec 9> "$BACKUP_DIR/.lock"
flock -n 9 || { echo "Another backup is running" >&2; exit 1; }

target="$BACKUP_DIR/careertracker-$(date -u +%Y%m%dT%H%M%SZ).dump.age"
test ! -e "$target"
trap 'rm -f "$target.partial"' EXIT

# pipefail: pg_dump başarısız olursa yarım dosya hiçbir zaman yedek adını almaz.
docker compose --env-file "$ENV_FILE" -f "$compose_file" exec -T db \
  pg_dump -U careertracker -d careertracker -Fc --no-owner --no-acl \
  | age -r "$AGE_RECIPIENT" > "$target.partial"
mv "$target.partial" "$target"

# Eskiler yalnızca yeni yedek başarıyla alındıktan sonra silinir.
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'careertracker-*.dump.age' -mtime "+$BACKUP_KEEP_DAYS" -delete
echo "$target"
