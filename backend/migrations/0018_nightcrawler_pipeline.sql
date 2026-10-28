-- P1: journey pipeline provenance + Nightcrawler run ledger.
ALTER TABLE "journeys" ADD COLUMN IF NOT EXISTS "pipeline_source" text;
ALTER TABLE "journeys" ADD COLUMN IF NOT EXISTS "materialized_from_session_id" text;
CREATE INDEX IF NOT EXISTS "journeys_pipeline_source_idx" ON "journeys" ("pipeline_source");

-- Backfill known materialize path from quality reasons.
UPDATE "journeys"
SET "pipeline_source" = 'COLLECTION_V3',
    "materialized_from_session_id" = "id"
WHERE "pipeline_source" IS NULL
  AND "quality_reasons"::text ILIKE '%MATERIALIZED_FROM_COLLECTION_V3%';

UPDATE "journeys"
SET "pipeline_source" = 'TRAVELDATA'
WHERE "pipeline_source" IS NULL;

CREATE TABLE IF NOT EXISTS "nightcrawler_runs" (
  "id" serial PRIMARY KEY,
  "kind" text NOT NULL,
  "status" text NOT NULL DEFAULT 'RUNNING',
  "started_at" timestamptz NOT NULL DEFAULT now(),
  "finished_at" timestamptz,
  "stats" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "error" text
);
CREATE INDEX IF NOT EXISTS "nightcrawler_runs_started_at_idx" ON "nightcrawler_runs" ("started_at");
CREATE INDEX IF NOT EXISTS "nightcrawler_runs_kind_idx" ON "nightcrawler_runs" ("kind");
CREATE INDEX IF NOT EXISTS "nightcrawler_runs_status_idx" ON "nightcrawler_runs" ("status");
