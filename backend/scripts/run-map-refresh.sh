#!/bin/sh
# Daily MAP job (mandatory): dual-key OSM match + map freshness bookkeeping.
# User collection data is mapped live on ingest; this job refreshes links and SLOs.
# Authority directory sync is a separate host cron (run-authority-sync.sh).
set -eu
KIND="${1:-MAP_REFRESH}"
ROOT=/home/rogue-server/services/betterroads
LOG_DIR="$ROOT/logs"
mkdir -p "$LOG_DIR"

if ! command -v docker >/dev/null 2>&1; then
  echo "docker is required" >&2
  exit 1
fi
if ! docker ps --format '{{.Names}}' | grep -q '^betterroads-backend$'; then
  echo "betterroads-backend is not running" >&2
  exit 1
fi

exec docker exec \
  -e OSM_MAP_MATCH_ENABLED="${OSM_MAP_MATCH_ENABLED:-true}" \
  -e NIGHTCRAWLER_PYTHON="${NIGHTCRAWLER_PYTHON:-python3}" \
  betterroads-backend \
  node /app/nightcrawler.cjs --kind "$KIND"
