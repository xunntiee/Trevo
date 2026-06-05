#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 ]]; then
  echo "Usage: $0 <db-dump-path> [uploads-dir] [env-file]"
  exit 1
fi

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DUMP_FILE="$1"
UPLOADS_DIR="${2:-}"
ENV_FILE="${3:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.prod.yml}"

if [[ ! -f "$DUMP_FILE" ]]; then
  echo "Dump file not found: $DUMP_FILE"
  exit 1
fi

echo "[restore] restoring database from $DUMP_FILE"
cat "$DUMP_FILE" | docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" \
  exec -T postgres pg_restore --clean --if-exists --no-owner -U trevo -d trevo_db

if [[ -n "$UPLOADS_DIR" ]]; then
  if [[ ! -d "$UPLOADS_DIR" ]]; then
    echo "Uploads directory not found: $UPLOADS_DIR"
    exit 1
  fi

  echo "[restore] restoring uploads from $UPLOADS_DIR"
  docker exec trevo-backend-prod sh -c 'rm -rf /app/uploads/*'
  docker cp "$UPLOADS_DIR/." trevo-backend-prod:/app/uploads
fi

echo "[restore] completed successfully"
