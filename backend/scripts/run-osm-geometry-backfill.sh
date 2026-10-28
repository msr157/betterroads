#!/bin/sh
# Backfill reference.roads.geometry from the Geofabrik India extract (authority overlay).
# Scoped to motorway/trunk/primary (+links) and NH/SH refs. Do not echo DATABASE_URL.
set -eu
cd /home/rogue-server/services/betterroads/authority-sync
PBF="${1:-osm/india-latest.osm.pbf}"
if [ ! -s "$PBF" ]; then
  echo "missing PBF: $PBF" >&2
  exit 1
fi
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname "$0")" && pwd)"
# Prefer script next to this file when deployed under backend/scripts; else authority-sync copy.
PY="$SCRIPT_DIR/backfill-osm-geometry.py"
if [ ! -f "$PY" ]; then
  PY=/home/rogue-server/services/betterroads/authority-sync/backfill-osm-geometry.py
fi
url=$(docker exec betterroads-backend printenv DATABASE_URL)
docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -v "$(dirname "$PY")":/work \
  -v "$(CDPATH= cd -- "$(dirname "$PBF")" && pwd)":/data \
  -w /work \
  python:3.12-slim \
  bash -c "apt-get update -qq && apt-get install -y -qq libexpat1 >/dev/null && pip install -q osmium 'psycopg[binary]' && python /work/backfill-osm-geometry.py /data/$(basename "$PBF") --apply"
