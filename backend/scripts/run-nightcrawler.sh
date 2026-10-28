#!/bin/sh
# Nightcrawler overnight entrypoint on rogue-server.
# Prefer: docker exec betterroads-backend node --import tsx scripts/nightcrawler.ts --kind FULL
# Or from host with DATABASE_URL set: pnpm --filter @betterroads/backend nightcrawler
set -eu
cd "$(dirname "$0")/.."
KIND="${1:-FULL}"
if command -v docker >/dev/null 2>&1 && docker ps --format '{{.Names}}' | grep -q '^betterroads-backend$'; then
  docker exec \
    -e NIGHTCRAWLER_PYTHON="${NIGHTCRAWLER_PYTHON:-python3}" \
    betterroads-backend \
    node --import tsx scripts/nightcrawler.ts --kind "$KIND"
else
  node --import tsx scripts/nightcrawler.ts --kind "$KIND"
fi
