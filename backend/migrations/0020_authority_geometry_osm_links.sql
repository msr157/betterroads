-- P3: optional OSM geometry on reference roads + dual-key segment↔
-- (does not wipe or replace road_segments cell keys).

ALTER TABLE reference.roads
  ADD COLUMN IF NOT EXISTS geometry jsonb,
  ADD COLUMN IF NOT EXISTS bbox_min_lat double precision,
  ADD COLUMN IF NOT EXISTS bbox_max_lat double precision,
  ADD COLUMN IF NOT EXISTS bbox_min_lon double precision,
  ADD COLUMN IF NOT EXISTS bbox_max_lon double precision;

CREATE INDEX IF NOT EXISTS reference_roads_bbox_idx
  ON reference.roads (bbox_min_lat, bbox_max_lat, bbox_min_lon, bbox_max_lon)
  WHERE geometry IS NOT NULL;

CREATE TABLE IF NOT EXISTS segment_osm_links (
  segment_key text PRIMARY KEY REFERENCES road_segments (segment_key) ON DELETE CASCADE,
  osm_way_id bigint NOT NULL,
  osm_road_id text REFERENCES reference.roads (id) ON DELETE SET NULL,
  confidence double precision NOT NULL DEFAULT 0,
  match_method text NOT NULL DEFAULT 'flagged_stub',
  matched_at timestamptz NOT NULL DEFAULT now(),
  stats jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS segment_osm_links_way_idx ON segment_osm_links (osm_way_id);
