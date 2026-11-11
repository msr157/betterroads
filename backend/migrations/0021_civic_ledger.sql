-- Civic ledger integration: extend contractors / road_contracts for Sarthak
-- city ledgers (pub.s1d.me), add segment↔contract junction, and a thin
-- officials directory (cityofficials.s1d.me) under reference.*.

ALTER TABLE contractors
  ADD COLUMN IF NOT EXISTS external_firm_id text,
  ADD COLUMN IF NOT EXISTS cin_pan text,
  ADD COLUMN IF NOT EXISTS total_works_won integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_revenue_cr double precision,
  ADD COLUMN IF NOT EXISTS single_bid_win_pct double precision,
  ADD COLUMN IF NOT EXISTS median_bid_ratio double precision,
  ADD COLUMN IF NOT EXISTS directors jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS associated_agencies jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_debarred boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS durability_rating double precision,
  ADD COLUMN IF NOT EXISTS source_id text,
  ADD COLUMN IF NOT EXISTS ledger_city text,
  ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS contractors_external_firm_uidx
  ON contractors (external_firm_id)
  WHERE external_firm_id IS NOT NULL;

ALTER TABLE road_contracts
  ADD COLUMN IF NOT EXISTS external_tender_id text,
  ADD COLUMN IF NOT EXISTS agency text,
  ADD COLUMN IF NOT EXISTS division_unit text,
  ADD COLUMN IF NOT EXISTS work_class text,
  ADD COLUMN IF NOT EXISTS sanctioned_estimate double precision,
  ADD COLUMN IF NOT EXISTS awarded_bid double precision,
  ADD COLUMN IF NOT EXISTS bids_count integer,
  ADD COLUMN IF NOT EXISTS calls_count integer,
  ADD COLUMN IF NOT EXISTS dlp_months integer,
  ADD COLUMN IF NOT EXISTS dlp_end_date date,
  ADD COLUMN IF NOT EXISTS flags_mask integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS spatial_confidence integer,
  ADD COLUMN IF NOT EXISTS matched_road_name text,
  ADD COLUMN IF NOT EXISTS ledger_city text,
  ADD COLUMN IF NOT EXISTS source_id text,
  ADD COLUMN IF NOT EXISTS fetched_at timestamptz,
  ADD COLUMN IF NOT EXISTS meta jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE UNIQUE INDEX IF NOT EXISTS road_contracts_external_tender_uidx
  ON road_contracts (external_tender_id)
  WHERE external_tender_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS road_contracts_ledger_city_idx ON road_contracts (ledger_city);
CREATE INDEX IF NOT EXISTS road_contracts_matched_road_idx ON road_contracts (matched_road_name);
CREATE INDEX IF NOT EXISTS road_contracts_dlp_end_idx ON road_contracts (dlp_end_date);

CREATE TABLE IF NOT EXISTS road_segment_contracts (
  segment_key text NOT NULL REFERENCES road_segments (segment_key) ON DELETE CASCADE,
  road_contract_id integer NOT NULL REFERENCES road_contracts (id) ON DELETE CASCADE,
  confidence_tier integer NOT NULL DEFAULT 3,
  match_distance_m double precision,
  match_method text NOT NULL DEFAULT 'road_name_token',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (segment_key, road_contract_id)
);

CREATE INDEX IF NOT EXISTS road_segment_contracts_contract_idx
  ON road_segment_contracts (road_contract_id);

CREATE TABLE IF NOT EXISTS reference.civic_officials (
  id text PRIMARY KEY,
  local_body_code text NOT NULL,
  city text NOT NULL,
  state_ut text,
  role text NOT NULL,
  office_or_ward text,
  person_name text,
  party text,
  phone text,
  email text,
  source_url text,
  source_note text,
  publish_contact boolean NOT NULL DEFAULT false,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  meta jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS reference_civic_officials_body_idx
  ON reference.civic_officials (local_body_code);
CREATE INDEX IF NOT EXISTS reference_civic_officials_city_idx
  ON reference.civic_officials (city);
