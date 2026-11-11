#!/bin/sh
# Daily AUTHORITY job (mandatory): who is responsible + where the road is.
# 1) MoRTH / NH schedule, LGD places, PMGSY district works, NHAI field units
# 2) OSM road metadata refresh (preserves geometry from backfill)
# DATABASE_URL is read inside the API container — never echo it.
set -eu
ROOT=/home/rogue-server/services/betterroads
SYNC_DIR="$ROOT/authority-sync"
cd "$SYNC_DIR"

if ! docker ps --format '{{.Names}}' | grep -q '^betterroads-backend$'; then
  echo "betterroads-backend is not running" >&2
  exit 1
fi

url=$(docker exec betterroads-backend printenv DATABASE_URL)
data_gov_key=$(docker exec betterroads-backend printenv DATA_GOV_IN_API_KEY || true)

run_cjs() {
  name="$1"
  soft="${2:-}"
  if [ ! -f "$SYNC_DIR/$name" ]; then
    echo "[authority] missing $name — skip" >&2
    return 0
  fi
  echo "[authority] $name…"
  if [ -n "$soft" ]; then
    docker run --rm --network postgresql_default \
      -e DATABASE_URL="$url" \
      -e DATA_GOV_IN_API_KEY="${data_gov_key:-}" \
      -v "$SYNC_DIR":/work \
      -w /work \
      node:24-alpine \
      node "$name" || echo "[authority] $name soft-fail (kept previous rows)" >&2
  else
    docker run --rm --network postgresql_default \
      -e DATABASE_URL="$url" \
      -e DATA_GOV_IN_API_KEY="${data_gov_key:-}" \
      -v "$SYNC_DIR":/work \
      -w /work \
      node:24-alpine \
      node "$name"
  fi
}

# Hard: national highway / authority directory (who is responsible)
run_cjs sync-authorities.cjs

# Soft: enrichments — keep previous rows on upstream blips
run_cjs sync-places.cjs soft
run_cjs sync-district-works.cjs soft
run_cjs sync-field-units.cjs soft

# Soft: Sarthak city ledgers (pub.s1d.me) + officials (cityofficials.s1d.me)
run_cjs sync-city-ledgers.cjs soft
run_cjs sync-city-officials.cjs soft

# Road network metadata (Geofabrik). Geometry preserved by importOsmRoads.
if [ -s osm/india-latest.osm.pbf ]; then
  echo "[authority] OSM road metadata refresh…"
  ./run-road-sync.sh || echo "[authority] road sync soft-fail (previous roads kept)" >&2
else
  echo "[authority] no india-latest.osm.pbf — skipping road metadata refresh" >&2
fi

echo "[authority] done"
