# Collection v3 API contract

Collection v3 is the **canonical mobile upload path** for BetterRoads.

Completing a **STANDARD** session with quality status `RECEIVED` **materializes** a
public `journeys` row (and road segments / events / hotspots / snapshots) via
`materializeCollectionJourney`. Clients must **not** dual-upload legacy
`/traveldata` for map updates. `/traveldata` remains available only to drain
older offline queues.

`CONTROLLED_RESEARCH` sessions never materialize to the public map; they stay
in `collection_*` tables for labeling and future model training.

## Modes

- `STANDARD` uploads accepted GPS samples, diagnostics, neutral candidate
  feature windows, and randomly sampled normal feature windows. It must have
  zero raw objects and zero research markers. On `RECEIVED`, the API sets
  `journeys.pipeline_source = COLLECTION_V3` and `accepted_at`.
- `CONTROLLED_RESEARCH` additionally uploads private gzip sensor objects and
  passenger/research-operator timestamp markers. The installation must be
  authorized for the exact vehicle class by an administrator.

Each session has exactly one vehicle class, subtype, mount, profile version,
feature version, and trigger version. CAR, BIKE, and AUTO_RICKSHAW datasets
are never mixed. BUS and TRUCK remain experimental collection-only classes;
OTHER is collection-ineligible.

## Protocol

All routes require the normal mobile bearer token and are available below
both `/api/user/mobile/collection` and `/user/mobile/collection`.

1. `GET /config?vehicleClass=CAR&deviceUuid=<uuid>` returns the authoritative
   immutable profile, supported modes, consent version, and limits.
2. `POST /sessions/init` reserves the client UUID and immutable identity.
   Repeating the same identity is idempotent; ownership or identity conflicts
   return `409`.
3. Controlled sessions call `POST /sessions/:id/raw-uploads` with manifests,
   then PUT gzip bytes to the returned private presigned URLs.
4. `POST /sessions/:id/complete` submits the strict v3 manifest. The server
   verifies quality and controlled-object metadata before transactionally
   storing feature windows and markers. For STANDARD + RECEIVED it also
   materializes the public map journey (idempotent on `sessionId`).
5. `POST /sessions/:id/cancel` marks incomplete objects for deletion.

Completion status is `received`, `quarantined`, or `duplicate`. A successful
materialize may include `mapJourneyId`, `mapSegments`, and `mapEvents` in the
JSON body. Malformed, unauthorized, cross-account, impossible, oversized, and
identity-conflicting requests are terminal. Quarantine is terminal but retains
diagnostics; it is excluded from public map materialization and from exports.

## Auth surface (related)

Mobile auth is **guest + Google + email OTP only**. Phone/SMS/Firebase OTP was
removed; those routes return `404`.

## Raw object format 1

Each window is deterministic gzip JSON, at most 1 MiB, containing:

- `formatVersion`, `windowId`, and a monotonic `timeBaseUs`;
- delta-microsecond accelerometer rows with full device axes plus
  gravity-aligned values and mount stability;
- delta-microsecond three-axis gyroscope rows.

Raw objects contain no user/account ID, installation UUID, route ID, session
ID, city, latitude, or longitude. Location remains in the access-controlled
session manifest. Objects are server-keyed under a vehicle/profile prefix,
private, checksummed, and governed by `COLLECTION_RAW_RETENTION_DAYS`.

## Local services

```sh
docker compose up -d collection-db collection-storage collection-storage-init
export DATABASE_URL=postgres://betterroads:betterroads-local-development-secret@127.0.0.1:55432/betterroads
cd backend
npm run db:migrate
```

Set the collection S3 variables from `backend/.env.example`, using
`http://127.0.0.1:9000` when the backend runs on the host. MinIO’s console is
at `http://127.0.0.1:9001`; the bucket is deliberately non-public.

## Nightcrawler

Overnight batch (`pnpm --filter @betterroads/backend nightcrawler`) runs AI
classify/rebuild (when Python package available), optional authority sync,
optional OSM dual-key match (`OSM_MAP_MATCH_ENABLED=true`), and freshness, and
writes `nightcrawler_runs` + `app_settings.map_freshness` plus SLO hour keys
(`map_freshness_sla_hours` default 36, `nightcrawler_max_age_hours` 30,
`reference_sync_max_age_hours` 168). Admin alerts include `materialize-gap`,
`map-stale`, `nightcrawler-failed`, `nightcrawler-stale`, and
`reference-sync-stale`. Public map paint never consumes `model_registry`
`EXPERIMENT` stages.
