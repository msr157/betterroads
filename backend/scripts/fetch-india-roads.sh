#!/bin/sh
# Refresh the Geofabrik India extract when its published checksum changes.
set -eu
dir=/home/rogue-server/services/betterroads/authority-sync/osm
mkdir -p "$dir"
cd "$dir"
ua='BetterRoads-road-sync/1.0 (https://betterroads.org)'
curl -fsSL -A "$ua" -o india-latest.osm.pbf.md5 \
  "https://download.geofabrik.de/asia/india-latest.osm.pbf.md5"
if [ -s india-latest.osm.pbf ] && md5sum -c india-latest.osm.pbf.md5 >/dev/null 2>&1; then
  echo "extract unchanged"
  exit 0
fi
curl -fL --retry 5 --retry-delay 5 -A "$ua" \
  -o india-latest.osm.pbf.partial \
  "https://download.geofabrik.de/asia/india-latest.osm.pbf"
mv india-latest.osm.pbf.partial india-latest.osm.pbf
echo "download-finished $(date -u +%Y-%m-%dT%H:%M:%SZ)" >> "$dir/download.log"
