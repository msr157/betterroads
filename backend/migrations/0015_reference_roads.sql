-- Mapped roads from the OpenStreetMap India extract. Separate from the
-- ministry highway schedule so a failed map import cannot wipe that table.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS reference.roads (
  id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES reference.sources (id),
  osm_id bigint NOT NULL,
  name text,
  ref text,
  highway_class text NOT NULL,
  state_ut text,
  source_url text NOT NULL,
  fetched_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS reference_roads_name_trgm ON reference.roads USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS reference_roads_ref_trgm ON reference.roads USING gin (ref gin_trgm_ops);
CREATE INDEX IF NOT EXISTS reference_roads_class_idx ON reference.roads (highway_class);
