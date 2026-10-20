-- Administrative places (LGD), rural district road works (PMGSY/OMMAS),
-- and agency field units (NHAI RO / PIU roster).
-- Kept in the reference schema alongside highway_stretches and roads.

CREATE TABLE IF NOT EXISTS reference.places (
  id text PRIMARY KEY,
  lgd_code integer NOT NULL,
  kind text NOT NULL,
  name text NOT NULL,
  name_local text,
  parent_id text,
  state_ut text NOT NULL,
  census_2011_code text,
  source_id text NOT NULL REFERENCES reference.sources (id),
  fetched_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS reference_places_kind_name_idx ON reference.places (kind, name);
CREATE INDEX IF NOT EXISTS reference_places_name_trgm ON reference.places USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS reference_places_lgd_code_idx ON reference.places (lgd_code);
CREATE INDEX IF NOT EXISTS reference_places_state_idx ON reference.places (state_ut);
CREATE UNIQUE INDEX IF NOT EXISTS reference_places_lgd_code_uniq ON reference.places (lgd_code);

CREATE TABLE IF NOT EXISTS reference.district_road_works (
  id text PRIMARY KEY,
  district_lgd_code integer,
  state_ut text NOT NULL,
  district_name text NOT NULL,
  scheme text NOT NULL,
  road_count integer NOT NULL DEFAULT 0,
  length_km double precision NOT NULL DEFAULT 0,
  expenditure double precision,
  source_url text NOT NULL,
  as_of text NOT NULL,
  fetched_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS reference_district_works_lgd_idx ON reference.district_road_works (district_lgd_code);
CREATE INDEX IF NOT EXISTS reference_district_works_state_dist_idx ON reference.district_road_works (state_ut, district_name);

CREATE TABLE IF NOT EXISTS reference.field_units (
  id text PRIMARY KEY,
  agency text NOT NULL,
  unit_kind text NOT NULL,
  name text NOT NULL,
  state_ut text NOT NULL,
  parent_unit_id text,
  source_url text NOT NULL,
  source_as_of text NOT NULL,
  fetched_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS reference_field_units_state_name_idx ON reference.field_units (state_ut, name);
CREATE INDEX IF NOT EXISTS reference_field_units_agency_idx ON reference.field_units (agency);
