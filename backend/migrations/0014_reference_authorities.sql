-- Official road-authority reference data. Kept out of the public schema so
-- user journeys and this fetched directory can be backed up and queried
-- together without sharing tables.

CREATE SCHEMA IF NOT EXISTS reference;

CREATE TABLE IF NOT EXISTS reference.sources (
  id text PRIMARY KEY,
  title text NOT NULL,
  publisher text NOT NULL,
  url text NOT NULL,
  page_url text NOT NULL,
  statement_as_of text NOT NULL,
  retrieved_at timestamptz,
  last_status text NOT NULL DEFAULT 'never',
  last_error text,
  row_count integer NOT NULL DEFAULT 0,
  content_sha256 text
);

CREATE TABLE IF NOT EXISTS reference.authorities (
  id text PRIMARY KEY,
  name text NOT NULL,
  kind text NOT NULL,
  jurisdiction text NOT NULL,
  website_url text NOT NULL,
  role_note text NOT NULL,
  state_ut text
);

CREATE TABLE IF NOT EXISTS reference.highway_stretches (
  id text PRIMARY KEY,
  source_id text NOT NULL REFERENCES reference.sources (id),
  authority_id text NOT NULL REFERENCES reference.authorities (id),
  serial_no text NOT NULL,
  schedule_no text NOT NULL,
  nh_number text NOT NULL,
  old_nh_number text,
  description text NOT NULL,
  state_ut text NOT NULL,
  length_km double precision NOT NULL,
  source_url text NOT NULL,
  source_as_of text NOT NULL,
  fetched_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS reference_highway_nh_idx ON reference.highway_stretches (nh_number);
CREATE INDEX IF NOT EXISTS reference_highway_state_idx ON reference.highway_stretches (state_ut);

CREATE TABLE IF NOT EXISTS reference.fetch_runs (
  id bigserial PRIMARY KEY,
  source_id text NOT NULL,
  started_at timestamptz NOT NULL,
  finished_at timestamptz,
  status text NOT NULL,
  rows_written integer,
  error text
);

CREATE TABLE IF NOT EXISTS reference.authority_checks (
  id bigserial PRIMARY KEY,
  authority_id text NOT NULL REFERENCES reference.authorities (id),
  checked_at timestamptz NOT NULL,
  http_status integer,
  final_url text,
  ok boolean NOT NULL,
  error text
);
