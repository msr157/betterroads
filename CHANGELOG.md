# Changelog

## [1.5.9] - 2026-10-28

### Ops follow-through
- Nightcrawler bundled as `nightcrawler.cjs` inside the API image; host cron runs `docker exec … node /app/nightcrawler.cjs`.
- OSM geometry backfill script (`backfill-osm-geometry.py`) for NH/SH + primary+ authority overlay.
- Road metadata sync preserves existing geometries across refresh.
- Mobile app version **1.5.9** (versionCode 15).

### P3 — authority overlay / OSM dual-key / SLOs / ML guard
- `reference.roads.geometry` (+ bbox) and `segment_osm_links` dual-key table (`0020`).
- Public `GET /api/public/reference/roads-geojson` + MapPage dashed amber authority layer; AuthorityLookup conflict/attribution copy.
- Website Docker build includes `@betterroads/design-tokens` workspace package.
- OSM way match behind `OSM_MAP_MATCH_ENABLED` (Nightcrawler step); never rewrites `segment_key`.
- Nightcrawler upserts SLO hours; admin alerts: `nightcrawler-stale`, `reference-sync-stale`; Overview shows SLOs.
- `modelPaintGuard` blocks EXPERIMENT/TRAINING from public paint; materialize documents no registry read.

### Auth (permanent)
- Removed phone/SMS/Firebase OTP entirely (routes return 404; `phone_otps` dropped; SMS gateway deleted).
- Auth surface is guest + Google + email OTP only; disposable-email gate on send-otp.
- Shared Drizzle `error.cause` unwrap + client-safe errors; `DATABASE_URL` required in production.
- `EXPOSE_DEV_OTP` only when not production and explicitly enabled.
- CI auth smoke gate (`test:auth-smoke`) asserts phone routes gone and SQL-leak guards.

### Mobile
- Autopilot defaults **off** (opt-in via `betterroads_auto_journey_enabled=1`).
- Onboarding/privacy copy aligned to real auth; `deleteAccount` clears token only after API success.
- Profile Google link status fixed; auth errors sanitized against SQL leaks.
- **Canonical map path:** collection v3 only (no dual traveldata write). Legacy traveldata queue is drain-only.

### Map pipeline / Nightcrawler
- `journeys.pipeline_source` + `materialized_from_session_id`; materialize stamps `COLLECTION_V3`.
- `nightcrawler_runs` ledger + `pnpm nightcrawler` / `run-nightcrawler.sh`.
- Admin alerts: `materialize-gap`, `map-stale`, `nightcrawler-failed`; `GET /api/admin/nightcrawler`.
- Dashboard Overview shows map freshness + last Nightcrawler run.
- Docs: collection-v3 contract + ARCHITECTURE_STATUS updated for RackOps / OpenFreeMap / materialize.

### P2 — scale / tokens / auth hardening
- Shared `@betterroads/design-tokens` (saffron + RQI); MapPage paints via `rqiColorExpression`.
- Landing: lazy RoadField (Three.js) + HorizontalStory; Lenis/GSAP load only when motion allowed.
- Public `/roads` cursor pagination (default 8k / max 12k) + `Cache-Tag: betterroads-public-map`.
- Google ID tokens verified via JWKS (`jose`); optional `GOOGLE_TOKENINFO_FALLBACK=true`.
- Device `install_secret_hash` + mobile SecureStore secret on guest auth; drop `users.phone`.
- Traveldata: Deprecation/Sunset/Warning headers; `TRAVELDATA_WRITES=deny` for hard cutover.
- Mobile `src/ui` primitives (`PrimaryButton`, `ErrorText`).

## [1.5.8] - 2026-10-28

### Mobile & UX
- Autopilot drive detection enabled by default with background location permission.
- Removed administrator UUID authorization roadblocks and collection mode chips.
- Uncluttered onboarding header by moving social buttons exclusively to the community card.
- Streamlined profile editor: removed redundant handle suggestions, date of birth, and gender questionnaires.
- Users navigate directly to the dashboard upon login without being trapped in setup forms.
- Isolated account deletion into a dedicated danger zone at the bottom of profile settings.

### Ingestion & Infrastructure
- Fixed authority sync nightly cron (`extract-driveable-roads.py`) by clearing existing PBF files.
- Added automatic serial sequence synchronization to data generation scripts.
- Enhanced backend auth error masking to prevent Drizzle / PostgreSQL SQL leakage to clients.

## [1.5.7] - 2026-10-28

### Mobile & sensing
- Raised GPS scoring accuracy from 25 m to 35 m for urban canyon fixes.
- Auto-journey stop dwell increased to ~180 s so traffic lights do not fragment trips.
- Native recording journals are kept until the user confirms discard; Start is not blocked after Keep.
- Buffered Android journal writes/reads and clearer foreground-service start failures.
- Dual-upload traveldata path tuples use `[lat, lon, timestamp]`.

### Backend & public map
- STANDARD / RECEIVED collection sessions materialize into journeys, segments, events, and snapshots.
- Email OTP rows are deleted after successful verify and email-link.
- Collection quality mean-accuracy threshold aligned to 35 m.

### Website & admin
- OpenFreeMap boundary layers hidden via dynamic style scan (India overlay retained).
- AnalyticsMap samples fitBounds points and can frame events-only queries.
- Download / releases surfaces bumped to v1.5.7.

## [1.5.6] - 2026-10-27

### Mobile
- Auto-journey motion detection with live HUD telemetry and GPS schema sanitization.

## [1.5.4] - 2026-10-26

### Mobile & Sensing
- Fixed-mount continuous calibration: Prevents orientation drift and eliminates persistent "Calibrating" state under heavy vehicle vibration (e.g. auto-rickshaws, two-wheelers).
- Whole-millisecond GPS timestamp precision: Mobile sensor pipeline writes integer-rounded elapsed millisecond timestamps matching ingestion schema expectations.

### Backend & Ingestion
- Fractional GPS timestamp normalization: API gracefully rounds fractional timestamps in legacy and incoming mobile client payloads to prevent upload validation rejections.
- Multi-vendor SMS failover: Automated cascaded dispatch across 2Factor and Fast2SMS gateways with persistent audit logging.

## [1.5.3] - 2026-10-26

### Identity and mobile

- Replaced required Google sign-in with device-linked "Enter BetterRoads"
  onboarding. Every contributor receives an immutable public ID and unique,
  editable username; email and Google identity are optional and unique when
  linked later.
- Added stable/test mobile channels: the website build keeps Google disabled,
  while GitHub prereleases retain Google sign-in and account-link testing.
- Added database-backed users, HMAC-hashed revocable sessions, Secure Store
  restoration, validated profile editing, logout, and account deletion.
- Authenticated journey ingestion is transactional and preserves legacy
  anonymous ownership. Only fully accepted contributions enter rankings.
- Fixed offline profile restoration and retained rejected/conflicting queued
  uploads for support inspection.
- Removed the obsolete Kotlin Android prototype after retaining its sensing
  formulas in the Expo sensor engine.

### Public map and administration

- Added opted-in monthly/lifetime contributor rankings and public contribution
  summaries without exposing private profile fields.
- Added published contractor/road-contract APIs, map overlays, road-popup
  accountability details, and full administrator CRUD/quoted CSV import.
- Replaced environment bearer administration with scrypt passwords, database
  sessions, first-account bootstrap, profile/security/preferences, search,
  derived alerts, map filters/layers, route replay, and GeoJSON export.

### Build and deployment

- Added `npm run build:apk`; it validates Docker/signing inputs and creates
  signed versioned APK/AAB artifacts plus `BetterRoads.apk` under
  `mobile/app/release/`.
- Added tag/manual GitHub release automation for stable `BetterRoads.apk` and
  separate `BetterRoads-Test.apk` prerelease artifacts.
- Made website, backend, and dashboard Docker contexts reproducible and expanded
  CI to build/typecheck/test every application and all three production images.
- API startup now fails when migrations or administrator bootstrap fail, and
  CORS supports the dashboard's PUT/DELETE workflows.
