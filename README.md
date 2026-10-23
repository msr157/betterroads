# BetterRoads

> AI-powered road condition monitoring and predictive maintenance for smarter cities.

[![CI](https://gitea.rackops.in/mayank/betterroads/actions/workflows/ci.yml/badge.svg)](https://gitea.rackops.in/mayank/betterroads/actions)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

---

## Overview

**BetterRoads** (v1.2.0) is a production-ready platform for road infrastructure intelligence. It combines mobile telemetry sensing, IoT sensor data, and machine learning to predict road degradation before it becomes a costly emergency. 

BetterRoads features a **fully compliant, open-source mapping stack** (utilizing MapLibre, CartoDB borderless tiles, and official boundary GeoJSONs) ensuring that maps respect regional mapping laws without relying on proprietary or paid APIs.

---

## Features

| Feature | Description |
|---|---|
| 🤖 AI Condition Mapping | CV + ML classification of road surface conditions |
| ⚡ Predictive Maintenance | Forecast failures weeks in advance |
| 📡 Real-Time Monitoring | Live IoT sensor + crowd-sourced telemetry reporting |
| 🗺️ Compliant Mapping | Open-source map stack strictly respecting regional political boundaries |
| 🗣️ Advanced Feedback | Spam-protected, profile-gated citizen feedback with automatic metadata capture |
| 📊 Analytics Dashboard | KPI tracking, live contract analytics, and condition trend reports |
| 🔧 Work Order Automation | Auto-generate and route repair orders |

---

## Local Development

```bash
git clone https://github.com/mayank/betterroads.git
cd betterroads
pnpm install
pnpm --filter @betterroads/backend dev
pnpm --filter website dev
# dashboard and mobile use their own npm installs; see their READMEs
```

The repository contains four deployable packages: `backend`, `website`,
`dashboard`, and the Expo app in `mobile/app`. Identity and migration setup is
documented in `docs/identity-and-admin.md`; signed Android releases use
`npm run build:apk` and are written to `mobile/app/release/`.

Or with Docker:
```bash
docker compose up --build
# → http://localhost
```

---

## Docker

```bash
docker build -t betterroads:latest .
docker run -p 80:80 betterroads:latest
```

Health check: `GET /health` → `{"status":"ok","service":"betterroads"}`

---

## Branch Strategy

| Branch | Purpose | Deploys |
|---|---|---|
| `main` | Production | ✅ Via `server-mcp` SSH + GitHub Actions CI (swarm/Dokploy retired) |
| `qa` | Staging / testing | CI only |
| `development` | Active development | No auto-deploy |

---

## CI/CD

```
git push → GitHub → main
  └─ ci.yml: Lint → Tests → Build → Docker health check
  └─ server-mcp: SSH to rogue-server (100.82.188.57)
       → cd /home/rogue-server/services/betterroads && git pull origin main
       → docker compose up -d --build
       → curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/api/health
       → (expect 200)
       → cloudflare-mcp: cf_purge_cache (frontends only)
```

Mobile APK/AAB release flow is separate: `.github/workflows/mobile-release.yml`
triggers on `v*` tags, builds in Docker, and uploads to GitHub Releases via
`softprops/action-gh-release`. The website's download button at
`/downloads/BetterRoads.apk` 302-redirects to the latest GitHub release asset
of the same name.

Secrets required in the mobile release workflow: `BETTERROADS_UPLOAD_KEYSTORE_BASE64`,
`BETTERROADS_KEYSTORE_PASSWORD`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`,
`EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`.

---

## Repository Structure

```
betterroads/
├── backend/       Hono API, PostgreSQL schema and migrations
├── dashboard/     authenticated administrator SPA
├── website/       public website and road map
├── mobile/app/    Expo Android/iOS application
├── ai/            Python analysis pipeline and tests
├── scripts/       release build wrappers
└── docs/          deployment, contracts, identity and release guides
```

---

## License

[MIT](LICENSE) © 2026 BetterRoads Contributors
