#!/bin/sh
# One-shot load of the already filtered ways file. Do not echo DATABASE_URL.
set -eu
cd /home/rogue-server/services/betterroads/authority-sync
url=$(docker exec betterroads-backend printenv DATABASE_URL)
exec docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -e OSM_PBF=/data/roads-only.osm.pbf \
  -v "$PWD":/work \
  -v "$PWD/osm":/data \
  -w /work \
  node:24-alpine \
  node sync-roads.cjs
