#!/usr/bin/env python3
"""
Backfill reference.roads.geometry + bbox from an OSM PBF for authority overlay.

Scope (keeps payload sane): motorway/trunk/primary(+links) OR ref contains NH/SH.
Uses osmium with locations=True. Writes TSV for COPY, or updates via psycopg if
DATABASE_URL is set and --apply is passed.

Usage:
  python backfill-osm-geometry.py india.osm.pbf out.tsv
  python backfill-osm-geometry.py india.osm.pbf --apply
"""
from __future__ import annotations

import json
import os
import sys
from typing import Iterable

import osmium

HIGH_CLASS = {
    "motorway",
    "motorway_link",
    "trunk",
    "trunk_link",
    "primary",
    "primary_link",
}


def wants_way(tags: osmium.osm.TagList) -> bool:
    highway = tags.get("highway")
    if highway in HIGH_CLASS:
        return True
    ref = (tags.get("ref") or "").upper()
    return "NH" in ref or "SH" in ref


def line_coords(way: osmium.osm.Way) -> list[list[float]] | None:
    coords: list[list[float]] = []
    for node in way.nodes:
        if not node.location.valid():
            return None
        coords.append([round(node.lon, 6), round(node.lat, 6)])
    if len(coords) < 2:
        return None
    return coords


class Collector(osmium.SimpleHandler):
    def __init__(self) -> None:
        super().__init__()
        self.rows: list[tuple[int, str, float, float, float, float]] = []

    def way(self, way: osmium.osm.Way) -> None:
        if not wants_way(way.tags):
            return
        coords = line_coords(way)
        if not coords:
            return
        lons = [c[0] for c in coords]
        lats = [c[1] for c in coords]
        geometry = json.dumps({"type": "LineString", "coordinates": coords}, separators=(",", ":"))
        self.rows.append(
            (
                int(way.id),
                geometry,
                min(lats),
                max(lats),
                min(lons),
                max(lons),
            )
        )


def write_tsv(path: str, rows: Iterable[tuple[int, str, float, float, float, float]]) -> int:
    count = 0
    with open(path, "w", encoding="utf-8") as fh:
        for osm_id, geometry, min_lat, max_lat, min_lon, max_lon in rows:
            # tabs cannot appear in compact JSON geometry
            fh.write(
                f"{osm_id}\t{geometry}\t{min_lat}\t{max_lat}\t{min_lon}\t{max_lon}\n"
            )
            count += 1
    return count


def apply_tsv(tsv_path: str, database_url: str) -> int:
    import psycopg

    with psycopg.connect(database_url) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TEMP TABLE osm_geom_load (
                  osm_id bigint PRIMARY KEY,
                  geometry jsonb NOT NULL,
                  bbox_min_lat double precision NOT NULL,
                  bbox_max_lat double precision NOT NULL,
                  bbox_min_lon double precision NOT NULL,
                  bbox_max_lon double precision NOT NULL
                )
                """
            )
            with open(tsv_path, "r", encoding="utf-8") as fh:
                with cur.copy(
                    "COPY osm_geom_load (osm_id, geometry, bbox_min_lat, bbox_max_lat, bbox_min_lon, bbox_max_lon) FROM STDIN"
                ) as copy:
                    while True:
                        chunk = fh.read(1024 * 1024)
                        if not chunk:
                            break
                        copy.write(chunk)
            cur.execute(
                """
                UPDATE reference.roads r
                SET geometry = l.geometry,
                    bbox_min_lat = l.bbox_min_lat,
                    bbox_max_lat = l.bbox_max_lat,
                    bbox_min_lon = l.bbox_min_lon,
                    bbox_max_lon = l.bbox_max_lon
                FROM osm_geom_load l
                WHERE r.osm_id = l.osm_id
                """
            )
            updated = cur.rowcount
        conn.commit()
    return updated


def main() -> None:
    if len(sys.argv) < 2:
        raise SystemExit("usage: backfill-osm-geometry.py <pbf> [out.tsv|--apply]")
    source = sys.argv[1]
    apply = len(sys.argv) >= 3 and sys.argv[2] == "--apply"
    out = None if apply else (sys.argv[2] if len(sys.argv) >= 3 else "osm-geometry.tsv")

    print(f"scanning {source} …", flush=True)
    handler = Collector()
    handler.apply_file(source, locations=True)
    print(f"collected {len(handler.rows)} ways with geometry", flush=True)
    if not handler.rows:
        raise SystemExit("no geometries collected")

    tsv_path = out or "/tmp/osm-geometry-backfill.tsv"
    write_tsv(tsv_path, handler.rows)
    print(f"wrote {tsv_path}", flush=True)

    if apply:
        database_url = os.environ.get("DATABASE_URL")
        if not database_url:
            raise SystemExit("DATABASE_URL required for --apply")
        updated = apply_tsv(tsv_path, database_url)
        print(f"updated {updated} reference.roads rows", flush=True)
        try:
            os.remove(tsv_path)
        except OSError:
            pass


if __name__ == "__main__":
    main()
