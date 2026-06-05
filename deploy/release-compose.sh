#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 3 ]]; then
  echo "Usage: $0 <backend-image> <migrate-image> <frontend-image> [env-file] [compose-file]"
  exit 1
fi

BACKEND_IMAGE="$1"
MIGRATE_IMAGE="$2"
FRONTEND_IMAGE="$3"

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${4:-$ROOT_DIR/.env.production}"
COMPOSE_FILE="${5:-$ROOT_DIR/docker-compose.prod.yml}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Env file not found: $ENV_FILE"
  exit 1
fi

echo "[release] backend image : $BACKEND_IMAGE"
echo "[release] migrate image : $MIGRATE_IMAGE"
echo "[release] frontend image: $FRONTEND_IMAGE"

export BACKEND_IMAGE
export MIGRATE_IMAGE
export FRONTEND_IMAGE

docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" pull migrate backend frontend
docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE" up -d postgres redis migrate backend frontend caddy --remove-orphans

echo "[release] deploy completed"
