#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${1:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.prod.yml}"
BACKUP_ROOT="${BACKUP_ROOT:-$ROOT_DIR/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
TARGET_DIR="$BACKUP_ROOT/$TIMESTAMP"

mkdir -p "$TARGET_DIR"

echo "[backup] writing snapshot to $TARGET_DIR"

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" \
  exec -T postgres pg_dump -U trevo -d trevo_db -Fc > "$TARGET_DIR/trevo_db.dump"

docker cp trevo-backend-prod:/app/uploads "$TARGET_DIR/uploads"

cat > "$TARGET_DIR/manifest.txt" <<EOF
timestamp=$TIMESTAMP
database_dump=trevo_db.dump
uploads_dir=uploads
retention_days=$RETENTION_DAYS
EOF

find "$BACKUP_ROOT" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENTION_DAYS" -exec rm -rf {} +

echo "[backup] completed successfully"
