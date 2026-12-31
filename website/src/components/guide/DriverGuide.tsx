import { useState, useEffect } from 'react';
import { SITE, APP_DOWNLOAD, LEGAL } from '@/lib/constants';
import SeoHead from '@/components/seo/SeoHead';

type ScenarioTab = 'autopilot' | 'manual' | 'mounts' | 'battery-privacy';

export default function DriverGuide() {
  const [activeTab, setActiveTab] = useState<ScenarioTab>('autopilot');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-viewport bg-paper text-ink">
      <SeoHead
        title="Driver & Rider Visual Guide | BetterRoads"
        description="Learn how BetterRoads works hands-free with Google Maps, which phone mounts are accepted, and how autopilot road sensing runs silently in the background."
        path="/guide"
      />

      {/* Header */}
      <header className="border-b border-line bg-paper/95 backdrop-blur-md sticky top-0 z-40">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-ink">
            {SITE.wordmark}
            <span className="text-saffron">.</span>
          </a>
          <div className="flex items-center gap-5 text-sm font-medium">
            <a href="/app" className="rounded-full bg-saffron px-4 py-1.5 text-xs font-semibold text-paper hover:bg-ink transition-colors">
              Download App
            </a>
            <a href="/map" className="link-underline text-ink-2 hover:text-ink transition-colors">
              Public Map
            </a>
            <a href="/" className="link-underline text-ink-2 hover:text-ink transition-colors">
              ← Home
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12 sm:py-16">
        {/* Eyebrow & Headline */}
        <div className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-saffron/30 bg-saffron/10 px-3 py-1 text-xs font-bold text-saffron uppercase tracking-wider mb-4">
            <span className="h-1.5 w-1.5 rounded-full bg-saffron animate-pulse" />
            Clear Visual Guide
          </div>
          <h1 className="font-display text-[clamp(2.2rem,5vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">
            How to ride &amp; drive with BetterRoads<span className="text-saffron">.</span>
          </h1>
          <p className="mt-4 text-base sm:text-lg leading-relaxed text-ink-2">
            Clear up all doubts in 60 seconds: from the zero-click Google Maps workflow to vehicle mount checks and background battery safety.
          </p>
        </div>

        {/* Tab Selection */}
        <div className="mt-10 flex flex-wrap gap-2 border-b border-line pb-4">
          <button
            type="button"
            onClick={() => setActiveTab('autopilot')}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'autopilot'
                ? 'bg-ink text-paper shadow-md'
                : 'bg-paper-2 text-ink-2 hover:text-ink hover:bg-line/20'
            }`}
          >
            🚀 Google Maps &amp; Autopilot
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('mounts')}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'mounts'
                ? 'bg-ink text-paper shadow-md'
                : 'bg-paper-2 text-ink-2 hover:text-ink hover:bg-line/20'
            }`}
          >
            📱 Mounts: What Counts vs Rejected
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('manual')}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'manual'
                ? 'bg-ink text-paper shadow-md'
                : 'bg-paper-2 text-ink-2 hover:text-ink hover:bg-line/20'
            }`}
          >
            ✋ Manual Start &amp; Stop
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('battery-privacy')}
            className={`rounded-full px-5 py-2.5 text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'battery-privacy'
                ? 'bg-ink text-paper shadow-md'
                : 'bg-paper-2 text-ink-2 hover:text-ink hover:bg-line/20'
            }`}
          >
            🛡️ Battery, Offline &amp; Privacy
          </button>
        </div>

        {/* Tab 1: Autopilot with Google Maps */}
        {activeTab === 'autopilot' && (
          <div className="mt-8 space-y-10 animate-fade-in">
            {/* Visual Flow diagram card */}
            <div className="rounded-3xl border border-line bg-paper-2 p-6 sm:p-10 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-saffron text-paper font-bold text-lg">
                  ⚡
                </span>
                <div>
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
                    The Hands-Free Google Maps Flow
                  </h2>
                  <p className="text-sm text-ink-2">Optional — turn on Autopilot once (off by default) for hands-free rides</p>
                </div>
              </div>

              {/* Graphic Flow Steps */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-8">
                {/* Step 1 */}
                <div className="relative rounded-2xl border border-line bg-paper p-5 flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-lg bg-saffron/15 text-saffron font-bold text-xs px-2.5 py-1 mb-3">
                      STEP 1
                    </span>
                    <h3 className="font-display font-bold text-base text-ink">Mount Phone</h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-2">
                      Place phone in bike handlebar holder or car dashboard cradle.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-line/60 flex items-center gap-2 text-xs font-semibold text-ink-3">
                    <span>🏍️ Handlebar or 🚗 Dash</span>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="relative rounded-2xl border border-line bg-paper p-5 flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-lg bg-saffron/15 text-saffron font-bold text-xs px-2.5 py-1 mb-3">
                      STEP 2
                    </span>
                    <h3 className="font-display font-bold text-base text-ink">Open Google Maps</h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-2">
                      Set destination in Maps. Start driving or riding normally.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-line/60 flex items-center gap-2 text-xs font-semibold text-ink-3">
                    <span>🗺️ Navigation on screen</span>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="relative rounded-2xl border border-line bg-paper p-5 flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-lg bg-saffron/15 text-saffron font-bold text-xs px-2.5 py-1 mb-3">
                      STEP 3
                    </span>
                    <h3 className="font-display font-bold text-base text-ink">Auto-Starts at &gt;8 km/h</h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-2">
                      BetterRoads senses continuous motion in background and records potholes silently.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-line/60 flex items-center gap-2 text-xs font-semibold text-saffron">
                    <span>⚡ Silent background HUD</span>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="relative rounded-2xl border border-line bg-paper p-5 flex flex-col justify-between">
                  <div>
                    <span className="inline-block rounded-lg bg-saffron/15 text-saffron font-bold text-xs px-2.5 py-1 mb-3">
                      STEP 4
                    </span>
                    <h3 className="font-display font-bold text-base text-ink">Auto-Stops &amp; Uploads</h3>
                    <p className="mt-2 text-xs leading-relaxed text-ink-2">
                      When parked (&lt;3 km/h for 3 mins), the journey finalizes and paints the public map.
                    </p>
                  </div>
                  <div className="mt-6 pt-4 border-t border-line/60 flex items-center gap-2 text-xs font-semibold text-ink-3">
                    <span>☁️ Zero-click sync</span>
                  </div>
                </div>
              </div>

              {/* Callout Info */}
              <div className="mt-8 rounded-xl bg-saffron/10 border border-saffron/20 p-4 sm:p-5 flex items-start gap-4">
                <span className="text-xl">💡</span>
                <div className="text-sm leading-relaxed text-ink">
                  <strong>Does it work when the phone screen is locked?</strong>
                  <p className="mt-1 text-ink-2">
                    Yes! On Android, BetterRoads runs as a foreground service with a persistent status bar notification. Even if you turn off your phone display during long highway rides, motion logging stays uninterrupted.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Mounts */}
        {activeTab === 'mounts' && (
          <div className="mt-8 space-y-10 animate-fade-in">
            <div className="rounded-3xl border border-line bg-paper-2 p-6 sm:p-10 shadow-sm">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
                Mount Quality: Why It Matters
              </h2>
              <p className="mt-2 text-sm sm:text-base leading-relaxed text-ink-2">
                BetterRoads uses precision accelerometer and gyroscope models. To tell the difference between a pothole and you typing a text message, the phone must have fixed contact with the vehicle chassis.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
                {/* Accepted Mounts */}
                <div className="rounded-2xl border border-green-600/30 bg-green-50/40 p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-green-600 text-white font-bold text-sm">
                      ✓
                    </span>
                    <h3 className="font-display text-lg font-bold text-green-950">
                      ACCEPTED (Valid Road Scores)
                    </h3>
                  </div>

                  <ul className="mt-6 space-y-4 text-sm text-green-900">
                    <li className="flex items-start gap-3">
                      <span className="font-bold text-green-700 mt-0.5">1.</span>
                      <div>
                        <strong>Bike Handlebar Clamp or Stem Holder:</strong>
                        <p className="text-xs text-green-800/80 mt-1">Transfers front suspension shock directly into sensor z-axis.</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="font-bold text-green-700 mt-0.5">2.</span>
                      <div>
                        <strong>Car Dashboard Cradle / Vent Mount:</strong>
                        <p className="text-xs text-green-800/80 mt-1">Chassis vibration matches true vehicle road undulation.</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="font-bold text-green-700 mt-0.5">3.</span>
                      <div>
                        <strong>Windshield Suction Holder:</strong>
                        <p className="text-xs text-green-800/80 mt-1">Stiff arm preserves high-frequency road roughness frequency.</p>
                      </div>
                    </li>
                  </ul>
                </div>

                {/* Rejected Mounts */}
                <div className="rounded-2xl border border-red-500/30 bg-red-50/40 p-6">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white font-bold text-sm">
                      ✕
                    </span>
                    <h3 className="font-display text-lg font-bold text-red-950">
                      REJECTED (Filtered Out by AI)
                    </h3>
                  </div>

                  <ul className="mt-6 space-y-4 text-sm text-red-900">
                    <li className="flex items-start gap-3">
                      <span className="font-bold text-red-700 mt-0.5">1.</span>
                      <div>
                        <strong>Handheld in Fingers / Typing:</strong>
                        <p className="text-xs text-red-800/80 mt-1">Hand sway and typing taps produce false positive spikes. Discarded.</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="font-bold text-red-700 mt-0.5">2.</span>
                      <div>
                        <strong>Loose in Trouser / Jacket Pocket:</strong>
                        <p className="text-xs text-red-800/80 mt-1">Fabric dampens road impact and leg motions simulate potholes. Filtered.</p>
                      </div>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="font-bold text-red-700 mt-0.5">3.</span>
                      <div>
                        <strong>Swinging Bag or Backpack:</strong>
                        <p className="text-xs text-red-800/80 mt-1">Pendulum swing corrupts GPS trajectory and gravity orientation.</p>
                      </div>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Manual Control */}
        {activeTab === 'manual' && (
          <div className="mt-8 space-y-10 animate-fade-in">
            <div className="rounded-3xl border border-line bg-paper-2 p-6 sm:p-10 shadow-sm">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
                Prefer Full Manual Control?
              </h2>
              <p className="mt-2 text-sm sm:text-base leading-relaxed text-ink-2">
                If you ride short errands or prefer controlling the exact second recording begins and ends, manual mode is one toggle away.
              </p>

              <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="rounded-2xl border border-line bg-paper p-6">
                  <div className="h-10 w-10 rounded-xl bg-paper-2 border border-line flex items-center justify-center font-bold text-saffron text-lg mb-4">
                    1
                  </div>
                  <h3 className="font-display font-bold text-base text-ink">Turn Off Autopilot</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    Autopilot is off by default. Whenever you enable it and want manual control back, flick the switch to <strong>MANUAL</strong>.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-paper p-6">
                  <div className="h-10 w-10 rounded-xl bg-paper-2 border border-line flex items-center justify-center font-bold text-saffron text-lg mb-4">
                    2
                  </div>
                  <h3 className="font-display font-bold text-base text-ink">Tap Start Journey</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    Check your vehicle type (Car / Motorcycle / Auto) and mount, then tap the prominent orange <strong>Start Journey</strong> button.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-paper p-6">
                  <div className="h-10 w-10 rounded-xl bg-paper-2 border border-line flex items-center justify-center font-bold text-saffron text-lg mb-4">
                    3
                  </div>
                  <h3 className="font-display font-bold text-base text-ink">Tap End &amp; Save</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    When you arrive, tap <strong>End Journey &amp; Save</strong>. Your ride summary and road score display immediately.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Battery & Privacy */}
        {activeTab === 'battery-privacy' && (
          <div className="mt-8 space-y-10 animate-fade-in">
            <div className="rounded-3xl border border-line bg-paper-2 p-6 sm:p-10 shadow-sm">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-ink">
                Built with Citizen Privacy &amp; Battery Efficiency
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
                <div className="rounded-2xl border border-line bg-paper p-6">
                  <span className="text-3xl mb-3 block">🔋</span>
                  <h3 className="font-display font-bold text-base text-ink">&lt;2% Battery Usage</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    When parked, sensors sleep. GPS checks run at balanced intervals so your battery stays healthy all day.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-paper p-6">
                  <span className="text-3xl mb-3 block">📡</span>
                  <h3 className="font-display font-bold text-base text-ink">100% Offline Resilience</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    No cell signal on rural roads or tunnels? All vibration data is stored safely in a local on-device journal and uploads when network returns.
                  </p>
                </div>

                <div className="rounded-2xl border border-line bg-paper p-6">
                  <span className="text-3xl mb-3 block">🛡️</span>
                  <h3 className="font-display font-bold text-base text-ink">No Identity Surveillance</h3>
                  <p className="mt-2 text-xs leading-relaxed text-ink-2">
                    Guest mode works with zero sign-up. We never ask for your phone number, contacts, microphone, or camera.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* CTA Bar */}
        <div className="mt-14 rounded-3xl bg-ink text-paper p-8 sm:p-12 text-center">
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Ready to turn your commute into civic power?
          </h2>
          <p className="mt-3 max-w-xl mx-auto text-sm sm:text-base text-paper/70 leading-relaxed">
            Download the Android APK, snap your phone onto your bike or car mount, and score your city&apos;s roads today.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <a
              href={APP_DOWNLOAD.playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-saffron px-8 py-3.5 font-display text-base font-semibold text-paper shadow-lg hover:bg-paper hover:text-ink transition-colors"
            >
              Get it on Google Play
            </a>
            <a
              href={APP_DOWNLOAD.apkUrl}
              download={APP_DOWNLOAD.apkName}
              className="rounded-full border border-paper/30 px-7 py-3.5 font-display text-base font-semibold text-paper hover:bg-paper/10 transition-colors"
            >
              Direct APK (v{APP_DOWNLOAD.version})
            </a>
            <a
              href="/map"
              className="rounded-full border border-paper/20 px-7 py-3.5 font-display text-base font-semibold text-paper/85 hover:bg-paper/10 transition-colors"
            >
              Explore Public Map →
            </a>
          </div>
        </div>

        {/* Footer info */}
        <div className="mt-16 border-t border-line pt-8 flex flex-wrap justify-between gap-4 text-xs text-ink-3">
          <p>© {new Date().getFullYear()} {LEGAL.companyName}. Made in India.</p>
          <div className="flex gap-4">
            <a href="/terms" className="hover:text-ink transition-colors">Terms</a>
            <a href="/privacy" className="hover:text-ink transition-colors">Privacy</a>
            <a href="/releases" className="hover:text-ink transition-colors">Changelog</a>
          </div>
        </div>
      </main>
    </div>
  );
}

