#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
test -f "$root/.env.deploy" || {
  echo 'Missing ignored .env.deploy; see ops/README.md.' >&2
  exit 1
}
exec docker compose --project-directory "$root" \
  --env-file "$root/.env.deploy" -f "$root/compose.yaml" \
  --project-name archkalinga-v14 "$@"
