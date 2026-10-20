#!/bin/sh
# Load driveable India roads from the Geofabrik extract into reference.roads.
# Keeps the previous table if the parse is too small. Do not echo DATABASE_URL.
set -eu
cd /home/rogue-server/services/betterroads/authority-sync
mkdir -p osm
exec 9>osm/road-sync.lock
flock -n 9 || exit 0
./fetch-india-roads.sh
src=osm/india-latest.osm.pbf
if [ ! -s "$src" ]; then
  echo "india extract is not downloaded yet" >&2
  exit 1
fi
pbf="$src"
if command -v osmium >/dev/null 2>&1; then
  osmium tags-filter "$src" w/highway --omit-referenced -o osm/roads-only.osm.pbf --overwrite
  pbf=osm/roads-only.osm.pbf
else
  docker run --rm \
    -v "$PWD/osm":/data \
    -v "$PWD":/work \
    -w /work \
    python:3.12-slim \
    bash -c "apt-get update -qq && apt-get install -y -qq libexpat1 && pip install -q osmium && python /work/extract-driveable-roads.py /data/india-latest.osm.pbf /data/roads-only.osm.pbf"
  pbf=osm/roads-only.osm.pbf
fi
url=$(docker exec betterroads-backend printenv DATABASE_URL)
docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -e OSM_PBF="/data/$(basename "$pbf")" \
  -v "$PWD":/work \
  -v "$PWD/osm":/data \
  -w /work \
  node:24-alpine \
  node sync-roads.cjs
