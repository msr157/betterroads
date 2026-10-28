#!/bin/sh
# Overnight Nightcrawler on rogue-server (API image binary — no host Node/tsx).
# Default MAP_REFRESH = dual-key OSM match + freshness (mandatory daily map job).
# Pass FULL for AI rebuild + map refresh. Authority directory sync is host cron.
set -eu
KIND="${1:-MAP_REFRESH}"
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
