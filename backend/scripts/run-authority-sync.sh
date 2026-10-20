#!/bin/sh
# Nightly refresh of reference tables (authorities, places, district works, field units).
# DATABASE_URL is read inside the API container and passed to a one-shot
# Node process. This script must not echo that value.
set -eu
cd /home/rogue-server/services/betterroads/authority-sync
url=$(docker exec betterroads-backend printenv DATABASE_URL)
data_gov_key=$(docker exec betterroads-backend printenv DATA_GOV_IN_API_KEY || echo "")

docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -v "$PWD":/work \
  -w /work \
  node:24-alpine \
  node sync-authorities.cjs

docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -e DATA_GOV_IN_API_KEY="$data_gov_key" \
  -v "$PWD":/work \
  -w /work \
  node:24-alpine \
  node sync-places.cjs || true

docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -v "$PWD":/work \
  -w /work \
  node:24-alpine \
  node sync-district-works.cjs || true

docker run --rm --network postgresql_default \
  -e DATABASE_URL="$url" \
  -v "$PWD":/work \
  -w /work \
  node:24-alpine \
  node sync-field-units.cjs || true

if [ -s osm/india-latest.osm.pbf ]; then
  ./run-road-sync.sh
fi
