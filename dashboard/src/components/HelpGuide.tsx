import { useState } from 'react';
import { Card } from './ui';

type HelpTab = 'faq-journeys' | 'architecture' | 'sections' | 'mobile-quality';

export default function HelpGuide() {
  const [activeTab, setActiveTab] = useState<HelpTab>('faq-journeys');

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink md:text-3xl">
              System Guide &amp; Architecture
            </h1>
            <p className="mt-1 text-sm text-ink-2">
              How BetterRoads works: mobile ingestion, data pipelines, journeys vs research collection, and dashboard wiring.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-bg-2 p-1">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse ml-2" />
            <span className="text-xs font-semibold text-ink-2 pr-2">System Online · v1.5.7</span>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="mt-6 flex flex-wrap gap-2 border-b border-line pb-3">
          <button
            onClick={() => setActiveTab('faq-journeys')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'faq-journeys'
                ? 'bg-saffron text-bg'
                : 'text-ink-2 hover:bg-bg-3 hover:text-ink'
            }`}
          >
            ❓ Why Journeys Aren&apos;t Showing Up
          </button>
          <button
            onClick={() => setActiveTab('architecture')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'architecture'
                ? 'bg-saffron text-bg'
                : 'text-ink-2 hover:bg-bg-3 hover:text-ink'
            }`}
          >
            🔌 How Things Are Wired Up
          </button>
          <button
            onClick={() => setActiveTab('mobile-quality')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'mobile-quality'
                ? 'bg-saffron text-bg'
                : 'text-ink-2 hover:bg-bg-3 hover:text-ink'
            }`}
          >
            📱 Mobile Recording &amp; Quality Gates
          </button>
          <button
            onClick={() => setActiveTab('sections')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === 'sections'
                ? 'bg-saffron text-bg'
                : 'text-ink-2 hover:bg-bg-3 hover:text-ink'
            }`}
          >
            🗺️ Dashboard Screens Glossary
          </button>
        </div>
      </div>

      {/* ── Tab 1: Why Journeys Aren't Showing Up ── */}
      {activeTab === 'faq-journeys' && (
        <div className="space-y-6">
          {/* Key Callout Box */}
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 backdrop-blur">
            <div className="flex items-start gap-4">
              <span className="text-3xl">💡</span>
              <div>
                <h3 className="text-lg font-bold text-amber-300">
                  Quick Answer: Why did my trip appear in &quot;Collection&quot; instead of &quot;Journeys&quot;, and why is it &quot;Uploading / Pending&quot;?
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">
                  In Android app v1.5+, trips record under the new <strong className="text-ink">Vehicle-Separated Collection Protocol (v3)</strong> located under <strong className="text-saffron">Research → Collection</strong>, not the legacy Operations → Journeys table. Sessions show &quot;Uploading / Pending&quot; with 0 km if the test drive was stationary or stopped before the 100-meter motion threshold was met.
                </p>
              </div>
            </div>
          </div>

          {/* Deep Explanation Grid */}
          <div className="grid gap-6 md:grid-cols-2">
            <Card className="p-6">
              <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-bg-3 text-saffron">1</span>
                Difference: Operations → Journeys vs. Research → Collection
              </div>
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-ink-2">
                <p>
                  <strong className="text-ink">Operations → Journeys (Legacy v1/v2):</strong> Public crowdsourced travel data uploaded to <code className="rounded bg-bg-3 px-1.5 py-0.5 text-ink">/api/user/mobile/traveldata</code>. Generates single aggregate RQI scores directly onto the public map.
                </p>
                <p>
                  <strong className="text-ink">Research → Collection (Current v3):</strong> High-fidelity vehicle-separated dataset uploaded to <code className="rounded bg-bg-3 px-1.5 py-0.5 text-ink">/api/user/mobile/collection</code>. Slices trips into 1-second neutral sensor windows for Car, Auto Rickshaw, and Two-Wheeler ML models. By design, it does <em>not</em> overwrite the public road map until audited.
                </p>
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center gap-2 font-display text-base font-bold text-ink">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-bg-3 text-saffron">2</span>
                Why Sessions Show &quot;Uploading / Pending / 0 Windows&quot;
              </div>
              <div className="mt-4 space-y-3 text-xs leading-relaxed text-ink-2">
                <p>
                  When you tap <strong>&quot;Start Journey&quot;</strong> in the mobile app, the app sends an initialization packet <code className="rounded bg-bg-3 px-1.5 py-0.5 text-ink">/collection/sessions/init</code>, which registers the session in Postgres with state <code className="rounded bg-bg-3 px-1.5 py-0.5 text-amber-400">UPLOADING</code>.
                </p>
                <p>
                  When you tap <strong>&quot;Stop&quot;</strong>, the app validates whether the journey meets the physical quality gates. If the phone was stationary, tested indoors, or traveled less than 100 meters, the app cancels the upload so bad sensor noise is not saved. The initial session entry remains in <code className="rounded bg-bg-3 px-1.5 py-0.5 text-amber-400">UPLOADING</code> until an upload finishes or is marked expired.
                </p>
              </div>
            </Card>
          </div>

          {/* How to run a successful test drive */}
          <Card className="p-6">
            <h3 className="font-display text-lg font-bold text-ink">How to Record an Accepted Trip (Checklist)</h3>
            <p className="mt-1 text-xs text-ink-3">To ensure a recorded drive passes all quality filters and processes completely:</p>
            
            <div className="mt-5 grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-bg-3 p-4">
                <div className="text-saffron font-bold text-sm">Step 1: Open Sky &amp; GPS</div>
                <p className="mt-1.5 text-xs text-ink-2 leading-relaxed">
                  Start outdoors or mounted on your vehicle dashboard. The app requires GPS accuracy ≤ 25 meters with at least 5 clean location fixes before motion tracking engages.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg-3 p-4">
                <div className="text-saffron font-bold text-sm">Step 2: Drive &gt; 100m</div>
                <p className="mt-1.5 text-xs text-ink-2 leading-relaxed">
                  Drive at normal vehicle speeds (&gt; 5.4 km/h) for at least 20 seconds. The motion filter needs actual movement to distinguish vehicle vibration from phone handling.
                </p>
              </div>
              <div className="rounded-xl border border-line bg-bg-3 p-4">
                <div className="text-saffron font-bold text-sm">Step 3: Tap Stop</div>
                <p className="mt-1.5 text-xs text-ink-2 leading-relaxed">
                  Tap Stop Journey. The app packages the sensor windows, uploads them to the server, and transitions the session to <code className="rounded bg-bg px-1 text-emerald-400">COMPLETE</code>.
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ── Tab 2: How Things Are Wired Up ── */}
      {activeTab === 'architecture' && (
        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="font-display text-lg font-bold text-ink">End-to-End System Architecture</h3>
            <p className="mt-1 text-xs text-ink-3">
              Telemetry flows from the mobile phone through the high-performance API into Postgres and the analytics pipeline.
            </p>

            {/* Visual Wiring Diagram */}
            <div className="mt-6 overflow-x-auto rounded-xl border border-line bg-bg p-5 font-mono text-xs text-ink-2">
              <div className="space-y-4 min-w-[700px]">
                <div className="flex items-center justify-between border-b border-line pb-3">
                  <div className="rounded-lg bg-bg-2 border border-line-strong px-3 py-2 text-center">
                    <div className="font-bold text-ink">📱 Mobile Client (Android)</div>
                    <div className="text-[10px] text-ink-3">Expo / React Native + Native Sensor Recorder</div>
                  </div>
                  <div className="text-saffron font-bold">─── HTTPS (JSON + gzip) ───▶</div>
                  <div className="rounded-lg bg-bg-2 border border-line-strong px-3 py-2 text-center">
                    <div className="font-bold text-ink">⚡ Fastify Backend API</div>
                    <div className="text-[10px] text-ink-3">Hono / Node.js on rogue-server :3000</div>
                  </div>
                  <div className="text-saffron font-bold">─── SQL Pool ───▶</div>
                  <div className="rounded-lg bg-bg-2 border border-line-strong px-3 py-2 text-center">
                    <div className="font-bold text-ink">🐘 PostgreSQL 16</div>
                    <div className="text-[10px] text-ink-3">betterroads_db on rogue-server :5432</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 pt-2">
                  <div className="rounded-lg border border-line bg-bg-2 p-3">
                    <div className="font-bold text-saffron text-[11px]">1. Ingestion Endpoints</div>
                    <ul className="mt-2 space-y-1 text-[10px] text-ink-3">
                      <li>• <code>POST /api/user/mobile/collection/sessions/init</code></li>
                      <li>• <code>POST /collection/sessions/:id/features</code></li>
                      <li>• <code>POST /collection/sessions/:id/complete</code></li>
                      <li>• <code>POST /api/user/mobile/traveldata</code> (legacy)</li>
                    </ul>
                  </div>

                  <div className="rounded-lg border border-line bg-bg-2 p-3">
                    <div className="font-bold text-saffron text-[11px]">2. Storage Schema</div>
                    <ul className="mt-2 space-y-1 text-[10px] text-ink-3">
                      <li>• <code>collection_sessions</code> (Trip metadata &amp; timing)</li>
                      <li>• <code>collection_windows</code> (1s sensor feature slices)</li>
                      <li>• <code>journeys</code> &amp; <code>road_segments</code> (Map layers)</li>
                      <li>• <code>road_events</code> (Bumps, swerves, potholes)</li>
                    </ul>
                  </div>

                  <div className="rounded-lg border border-line bg-bg-2 p-3">
                    <div className="font-bold text-saffron text-[11px]">3. Dashboard &amp; Analytics</div>
                    <ul className="mt-2 space-y-1 text-[10px] text-ink-3">
                      <li>• <code>admin.betterroads.org</code> (:8001)</li>
                      <li>• MapLibre GL + Carto Dark Basemap</li>
                      <li>• GeoJSON RQI vector layers</li>
                      <li>• Human Labeling &amp; AI export workspace</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          {/* Infrastructure Fleet Summary */}
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="p-4">
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Node: rogue-server</div>
              <div className="mt-1 font-mono text-xs text-saffron">100.82.188.57</div>
              <p className="mt-2 text-xs text-ink-2">
                Hosts Postgres database (:5432), Backend API (:3000), Admin Dashboard (:8001), and Website (:8000).
              </p>
            </Card>

            <Card className="p-4">
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Node: mainframe</div>
              <div className="mt-1 font-mono text-xs text-saffron">100.82.217.249</div>
              <p className="mt-2 text-xs text-ink-2">
                Hosts RackOps Hub (:8090), Private Docker Registry (:5443), and Fleet Edge Proxy (:80).
              </p>
            </Card>

            <Card className="p-4">
              <div className="text-xs font-semibold text-ink-3 uppercase tracking-wider">Node: vps</div>
              <div className="mt-1 font-mono text-xs text-saffron">100.82.107.228</div>
              <p className="mt-2 text-xs text-ink-2">
                Hosts Stalwart Mail (:587 SMTP), Roundcube webmail (:8088), and Cloudflare Tunnel.
              </p>
            </Card>
          </div>
        </div>
      )}

      {/* ── Tab 3: Mobile Recording & Quality Gates ── */}
      {activeTab === 'mobile-quality' && (
        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="font-display text-lg font-bold text-ink">The 4 Recording Quality Gates</h3>
            <p className="mt-1 text-xs text-ink-3">
              BetterRoads enforces strict physical motion and sensor gates to prevent stationary drift, pocket movement, or poor GPS from polluting the road database.
            </p>

            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-4 rounded-xl border border-line bg-bg-3 p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 font-bold text-sm">
                  1
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">GPS Accuracy Gate (≤ 25 meters)</h4>
                  <p className="mt-1 text-xs text-ink-2 leading-relaxed">
                    GPS fixes with horizontal accuracy radius greater than 25 meters are rejected by the <code className="text-saffron">MotionFilter</code>. At least 5 consecutive reliable fixes are mandatory before motion estimation begins.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-xl border border-line bg-bg-3 p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400 font-bold text-sm">
                  2
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">Movement Speed Gate (&gt; 5.4 km/h / 1.5 m/s)</h4>
                  <p className="mt-1 text-xs text-ink-2 leading-relaxed">
                    Sensors only classify as &quot;moving&quot; when speed exceeds 1.5 m/s. While a car is stopped at a traffic signal, sensor collection automatically pauses and transitions to stationary duration.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-xl border border-line bg-bg-3 p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/20 text-blue-400 font-bold text-sm">
                  3
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">Minimum Journey Distance Gate (≥ 100 meters)</h4>
                  <p className="mt-1 text-xs text-ink-2 leading-relaxed">
                    A completed journey must encompass at least 100 meters of cumulative accepted motion and at least 20 seconds of moving duration. Short test stops return <code className="text-saffron">null</code> in the mobile app.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4 rounded-xl border border-line bg-bg-3 p-4">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-purple-500/20 text-purple-400 font-bold text-sm">
                  4
                </div>
                <div>
                  <h4 className="text-sm font-bold text-ink">Mount Orientation &amp; Calibration</h4>
                  <p className="mt-1 text-xs text-ink-2 leading-relaxed">
                    The app uses a 3D gravity-alignment quaternion to decouple the phone&apos;s physical mounting angle from true vertical and forward vehicle acceleration. If the phone is constantly tumbling, mount stability drops and windows are flagged.
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* ── Tab 4: Dashboard Screens Glossary ── */}
      {activeTab === 'sections' && (
        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="font-display text-lg font-bold text-ink">Dashboard Navigation Map</h3>
            <p className="mt-1 text-xs text-ink-3">
              Quick guide to all 14 screens available in the BetterRoads Admin Console.
            </p>

            <div className="mt-6 grid gap-6 md:grid-cols-2">
              {/* Operations Group */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-saffron">Operations</div>
                <div className="rounded-xl border border-line bg-bg-3 p-3.5 space-y-2 text-xs">
                  <div>
                    <strong className="text-ink">Overview:</strong> Network-wide high-level metrics: total waitlist signups, active registered devices, completed journeys, detected road events, and 14-day history chart.
                  </div>
                  <div>
                    <strong className="text-ink">Live:</strong> Real-time city telemetry showing drivers currently mapping on the road.
                  </div>
                  <div>
                    <strong className="text-ink">Journeys:</strong> Full list of public crowdsourced journeys with RQI scores, route duration, distance, and road event breakdowns.
                  </div>
                  <div>
                    <strong className="text-ink">Devices:</strong> Hardware inventory tracking phone models (e.g. Samsung SM-S918B), Android/iOS versions, and user pairings.
                  </div>
                  <div>
                    <strong className="text-ink">Waitlist:</strong> Email registrations captured from the public website landing page.
                  </div>
                  <div>
                    <strong className="text-ink">Feedback:</strong> Suggestions, bug reports, and user feedback sent via the in-app or website feedback widget.
                  </div>
                </div>
              </div>

              {/* Research Group */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-saffron">Research</div>
                <div className="rounded-xl border border-line bg-bg-3 p-3.5 space-y-2 text-xs">
                  <div>
                    <strong className="text-ink">Collection:</strong> Vehicle-separated research sessions (Car, Auto Rickshaw, Two-Wheeler, Bus) capturing raw 1-second vibration windows for AI model development.
                  </div>
                  <div>
                    <strong className="text-ink">Labeling:</strong> Annotation workstation for labeling vibration candidates (pothole vs speed breaker vs manhole) with dual-reviewer agreement.
                  </div>
                  <div>
                    <strong className="text-ink">Surveyed routes:</strong> Ground-truth calibration routes mapped with certified survey vehicles.
                  </div>
                  <div>
                    <strong className="text-ink">Research devices:</strong> Hardware authorized for high-frequency raw object uploads without rate-limiting.
                  </div>
                </div>
              </div>

              {/* Intelligence Group */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-saffron">Intelligence</div>
                <div className="rounded-xl border border-line bg-bg-3 p-3.5 space-y-2 text-xs">
                  <div>
                    <strong className="text-ink">Map Analytics:</strong> Geospatial workbench displaying road segments color-coded by RQI condition (green/amber/red), bump events, and municipal overlays on Carto Dark basemaps.
                  </div>
                  <div>
                    <strong className="text-ink">Contracts:</strong> Public road work contracts, contractor names, budgets, and tender references linked to road geometries.
                  </div>
                  <div>
                    <strong className="text-ink">Authorities:</strong> Directory of local municipal corporations, PWD wards, NHAI field units, and district road managers.
                  </div>
                </div>
              </div>

              {/* Administration Group */}
              <div className="space-y-3">
                <div className="text-xs font-bold uppercase tracking-wider text-saffron">Administration</div>
                <div className="rounded-xl border border-line bg-bg-3 p-3.5 space-y-2 text-xs">
                  <div>
                    <strong className="text-ink">Profile &amp; security:</strong> Administrator credentials, password updates, session tokens, and table compaction preferences.
                  </div>
                  <div>
                    <strong className="text-ink">System Guide &amp; Help:</strong> This comprehensive architectural guide and pipeline reference manual.
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
