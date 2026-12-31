import { useEffect, useState } from 'react';
import { APP_DOWNLOAD, LEGAL, SITE } from '@/lib/constants';
import { RELEASES } from '@/data/releases';

/**
 * /app — the Android app download page. The APK is distributed straight
 * from betterroads.org (early access) while the Play Store listing clears
 * review; the page explains sideloading in three steps and stays honest
 * about the permissions the app asks for.
 */
export default function AppDownload() {
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    if (modalOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [modalOpen]);

  const latestRelease = RELEASES.find((r) => r.isLatest) ?? RELEASES[0]!;

  return (
    <div className="min-h-viewport bg-paper text-ink">
      {/* Header — same shell as the legal pages */}
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-ink">
            {SITE.wordmark}
            <span className="text-saffron">.</span>
          </a>
          <div className="flex items-center gap-5">
            <a
              href="/releases"
              className="link-underline text-sm font-medium text-ink-2 transition-colors hover:text-ink"
            >
              Changelog
            </a>
            <a
              href="/map"
              className="link-underline text-sm font-medium text-ink-2 transition-colors hover:text-ink"
            >
              Public panel
            </a>
            <a
              href="/"
              className="link-underline text-sm font-medium text-ink-2 transition-colors hover:text-ink"
            >
              ← Home
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
        <p className="eyebrow mb-4">The app</p>
        <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink">
          Every ride scores the road<span className="text-saffron">.</span>
        </h1>
        <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-2">
          Mount your phone, start a journey, and drive like you always do. The
          BetterRoads app reads the bumps your vehicle feels and turns them into
          a public, undeniable map of India&apos;s road quality.
        </p>

        {/* Download card */}
        <div className="mt-10 rounded-2xl border border-line bg-paper-2 p-8">
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={APP_DOWNLOAD.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2.5 rounded-full bg-saffron px-8 py-4 font-display text-lg font-semibold text-paper shadow-[0_18px_44px_-14px_rgba(224,97,28,0.7)] transition-colors hover:bg-ink"
              >
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M3.609 1.814 13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92Zm10.89 10.893 2.302 2.302-10.937 6.333 8.635-8.635Zm3.199-3.198 2.807 1.626a1 1 0 0 1 0 1.73l-2.808 1.626L15.206 12l2.492-2.491ZM5.864 2.658 16.8 8.99l-2.302 2.302-8.634-8.634Z" />
                </svg>
                Get it on Google Play
              </a>
              <a
                href={APP_DOWNLOAD.apkUrl}
                download={APP_DOWNLOAD.apkName}
                className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-paper px-6 py-4 font-display text-base font-semibold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper"
              >
                Direct APK ↓
              </a>
            </div>
            <div className="text-sm leading-relaxed text-ink-2">
              <p>
                Version {APP_DOWNLOAD.version} · Live on Google Play &amp; direct APK ·{' '}
                {APP_DOWNLOAD.requirement}
              </p>
              <p className="text-ink-3">
                Free, no email or Google account required. Automatic updates via Google Play.
              </p>
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="link-underline font-medium text-saffron cursor-pointer transition-opacity hover:opacity-80"
                >
                  What&apos;s new in v{APP_DOWNLOAD.version} →
                </button>
                <span className="text-ink-3">·</span>
                <a
                  href="/releases"
                  className="link-underline font-medium text-ink-3 hover:text-ink transition-colors"
                >
                  All versions
                </a>
              </div>
            </div>
          </div>
        </div>


        {/* Visual Guide Callout */}
        <div className="mt-8 rounded-2xl border border-saffron/40 bg-saffron/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <span className="text-2xl mt-0.5">🚀</span>
            <div>
              <h3 className="font-display font-bold text-base text-ink">
                How It Works: Optional Hands-Free Google Maps Flow
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-ink-2 leading-relaxed">
                Enable Autopilot once on the dashboard (off by default), mount your phone, open Google Maps for navigation, and BetterRoads auto-records at &gt;8 km/h.
              </p>
            </div>
          </div>
          <a
            href="/guide"
            className="inline-flex items-center justify-center rounded-full bg-ink px-5 py-2.5 text-xs font-bold text-paper hover:bg-saffron transition-colors whitespace-nowrap shrink-0"
          >
            View Visual Guide →
          </a>
        </div>

        {/* Install steps */}
        <section className="mt-14">
          <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
            <span className="text-saffron">1.</span> Install
          </h2>
          <div className="mt-3 space-y-3 text-[0.975rem] leading-relaxed text-ink-2">
            <p>
              Install directly from{' '}
              <a
                href={APP_DOWNLOAD.playStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="link-underline font-medium text-saffron"
              >
                Google Play
              </a>{' '}
              for automatic updates (recommended), or open the downloaded{' '}
              <strong className="text-ink">{APP_DOWNLOAD.apkName}</strong> from your
              notifications or Files app to sideload directly.
            </p>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
            <span className="text-saffron">2.</span> Mount &amp; ride
          </h2>
          <div className="mt-3 space-y-3 text-[0.975rem] leading-relaxed text-ink-2">
            <p>
              Fix your phone to a dashboard or handlebar holder, pick your vehicle,
              and tap <strong className="text-ink">Start journey</strong> (or opt in to{' '}
              <strong className="text-ink">Autopilot</strong>). Android keeps recording
              through a visible foreground notification even if your screen is locked —
              end the journey when you arrive and it uploads itself (or waits for network).
            </p>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
            <span className="text-saffron">3.</span> Watch the map fill in
          </h2>
          <div className="mt-3 space-y-3 text-[0.975rem] leading-relaxed text-ink-2">
            <p>
              Every journey paints the{' '}
              <a href="/map" className="link-underline font-medium text-saffron">
                public panel
              </a>{' '}
              with scored road segments and detected potholes — building the
              public record, ride by ride.
            </p>
          </div>
        </section>

        {/* Privacy note */}
        <div className="mt-14 rounded-2xl border border-line p-6 text-sm leading-relaxed text-ink-2">
          <p className="eyebrow mb-2">What it collects</p>
          <p>
            Location while a journey you started is running (plus background location
            only if you explicitly opt in to Autopilot after reading the in-app
            disclosure), motion-sensor readings, a random install ID, and a private
            contributor ID with a unique username. No email, phone number, or contacts
            are required. Full details in the{' '}
            <a href="/privacy" className="link-underline font-medium text-ink">
              Privacy Policy
            </a>
            .
          </p>
        </div>

        {/* Footer */}
        <div className="mt-16 border-t border-line pt-8">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <a href="/terms" className="link-underline font-medium text-ink-2 hover:text-ink">
              Terms of Service
            </a>
            <a href="/privacy" className="link-underline font-medium text-ink-2 hover:text-ink">
              Privacy Policy
            </a>
          </div>
          <p className="mt-6 text-sm text-ink-3">
            © {new Date().getFullYear()} {LEGAL.companyName}. Made in India.
          </p>
        </div>
      </main>

      {/* What's New Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-ink/70 backdrop-blur-sm transition-opacity"
            onClick={() => setModalOpen(false)}
          />

          {/* Modal Container */}
          <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-paper p-6 sm:p-8 shadow-2xl">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-line pb-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center rounded-full bg-saffron/10 px-2.5 py-0.5 text-xs font-bold text-saffron">
                    Latest Release
                  </span>
                  <span className="text-xs font-semibold text-ink-3">
                    {latestRelease.date}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                  v{latestRelease.version} — {latestRelease.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-full p-2 text-ink-3 hover:bg-paper-2 hover:text-ink transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Content */}
            <div className="mt-6 space-y-6">
              <p className="text-sm leading-relaxed text-ink-2 sm:text-base">
                {latestRelease.summary}
              </p>

              {/* Highlights */}
              <div>
                <h4 className="eyebrow mb-3">Key Highlights & Improvements</h4>
                <div className="space-y-4">
                  {latestRelease.sections.map((section, sIdx) => (
                    <div key={sIdx} className="space-y-2">
                      <span className="rounded-md bg-saffron/15 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-wider text-saffron">
                        {section.category}
                      </span>
                      <div className="space-y-2.5">
                        {section.items.map((item, iIdx) => (
                          <div
                            key={iIdx}
                            className="rounded-xl border border-line bg-paper-2 p-3.5 transition-colors"
                          >
                            <p className="font-display text-sm font-bold text-ink">
                              {item.title}
                            </p>
                            <p className="mt-1 text-xs leading-relaxed text-ink-2">
                              {item.description}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6">
              <a
                href="/releases"
                className="link-underline text-xs font-semibold text-ink-2 hover:text-ink transition-colors"
              >
                View full changelog archive →
              </a>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-line px-5 py-2 text-xs font-semibold text-ink hover:bg-paper-2 transition-colors cursor-pointer"
                >
                  Close
                </button>
                <a
                  href={APP_DOWNLOAD.apkUrl}
                  download={APP_DOWNLOAD.apkName}
                  className="rounded-full border border-line-strong px-5 py-2 text-xs font-semibold text-ink hover:bg-paper-2 transition-colors"
                >
                  Direct APK
                </a>
                <a
                  href={APP_DOWNLOAD.playStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-saffron px-5 py-2 text-xs font-semibold text-paper shadow-sm hover:bg-ink transition-colors"
                >
                  Get on Google Play
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
