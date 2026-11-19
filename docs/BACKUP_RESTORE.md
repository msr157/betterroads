# BetterRoads — database backup & restore

Database: **`betterroads_db`** on dogfood host **`postgres-production`** (mainframe).

## Product path (RackOps)

Backups are a **RackOps Lite** feature — not something BetterRoads ships itself.

1. Open the Postgres (or BetterRoads DB) service in [dash.rackops.in](https://dash.rackops.in).
2. **Backups → Schedule**: enable interval + retain.
3. Choose destinations (local on the node, S3/Spaces/B2/R2, Google Drive / Mega / OneDrive via rclone remotes, etc.).
4. Restore from the dashboard snapshot list into the same or a new service.

See `Rackops/docs/DEVELOPMENT_ROADMAP_DOKPLOY.md` Wave 2.

## Ops safety net (fleet)

Until the RackOps policy covers this DB, mainframe still runs:

- `/data/scripts/backup-postgres.sh` every 6h → `/data/backups/postgres/dump_*.sql.gz`

## Manual emergency dump (break-glass only)

```bash
docker exec postgres-production pg_dump -U gitea -Fc --no-owner --no-acl betterroads_db \
  > /data/backups/postgres/betterroads_db-emergency.dump
```

Never restore over production without an explicit maintenance window.

## Also protect

| Asset | Notes |
|---|---|
| API env / secrets | SMTP, Google, JWT — RackOps vault |
| Mobile release artifacts | Hub artifact store + Front Door |
| OSM / road sync inputs | Large; exclude from nightly unless requested |
