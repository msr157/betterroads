#!/bin/sh
# Nightcrawler overnight entrypoint on rogue-server.
# Runs the bundled nightcrawler.cjs inside betterroads-backend (no host Node/tsx).
set -eu
KIND="${1:-FULL}"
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
