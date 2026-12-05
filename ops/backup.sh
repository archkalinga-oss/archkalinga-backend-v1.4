#!/usr/bin/env bash
# Future operator command; never invoked by application startup or CI.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
umask 077
mkdir -p "$root/.backups"
chmod 700 "$root/.backups"
file="$root/.backups/archkalinga-v14-$(date -u +%Y%m%dT%H%M%SZ)-$$.dump"
trap 'rm -f "$file.partial"' EXIT
bash "$root/ops/compose.sh" exec -T db \
  pg_dump -U archkalinga -d archkalinga_v14 --format=custom > "$file.partial"
test -s "$file.partial"
mv "$file.partial" "$file"
printf '%s\n' "$file"
