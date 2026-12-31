import { useEffect, useState } from 'react';
import { APP_DOWNLOAD, LEGAL, SITE } from '@/lib/constants';
import { RELEASES } from '@/data/releases';

export default function ReleasesPage() {
  const [selectedVersion, setSelectedVersion] = useState<string>(RELEASES[0]?.version ?? '1.5.3');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const latestRelease = RELEASES.find((r) => r.isLatest) ?? RELEASES[0]!;

  return (
    <div className="min-h-viewport bg-paper text-ink">
      {/* Top Header */}
      <header className="border-b border-line bg-paper sticky top-0 z-40 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-ink">
            {SITE.wordmark}
            <span className="text-saffron">.</span>
          </a>
          <div className="flex items-center gap-5">
            <a
              href={APP_DOWNLOAD.playStoreUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-full bg-saffron px-4 py-1.5 text-xs font-semibold text-paper shadow-sm transition-colors hover:bg-ink"
            >
              Google Play
            </a>
            <a
              href="/map"
              className="link-underline text-sm font-medium text-ink-2 transition-colors hover:text-ink hidden sm:inline"
            >
              Public map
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

      <main className="mx-auto max-w-4xl px-6 py-12 sm:py-16">
        {/* Hero Section */}
        <div className="mb-12">
          <div className="flex items-center gap-3">
            <p className="eyebrow">Changelog & Releases</p>
            <span className="inline-flex items-center rounded-full bg-saffron/10 px-2.5 py-0.5 text-xs font-bold text-saffron">
              v{APP_DOWNLOAD.version} Active
            </span>
          </div>
          <h1 className="mt-3 font-display text-[clamp(2.2rem,5vw,3.5rem)] font-extrabold leading-[1.05] tracking-[-0.03em] text-ink">
            Every update makes road evidence sharper<span className="text-saffron">.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-2">
            BetterRoads is developed in the open. Review all mobile app versions, signal processing updates,
            and platform enhancements without leaving the site.
          </p>
        </div>

        {/* Quick Jump Bar */}
        <div className="mb-10 flex flex-wrap items-center gap-2 border-b border-line pb-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-ink-3 mr-2">
            Jump to:
          </span>
          {RELEASES.map((rel) => (
            <a
              key={rel.version}
              href={`#release-${rel.version}`}
              onClick={() => setSelectedVersion(rel.version)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                selectedVersion === rel.version
                  ? 'bg-ink text-paper'
                  : 'bg-paper-2 text-ink-2 hover:bg-paper-3 hover:text-ink'
              }`}
            >
              v{rel.version}
              {rel.isLatest && <span className="ml-1 text-saffron font-bold">●</span>}
            </a>
          ))}
        </div>

        {/* Latest Release Featured Card */}
        <section id={`release-${latestRelease.version}`} className="mb-14 scroll-mt-24">
          <div className="rounded-3xl border-2 border-saffron/30 bg-paper-2 p-8 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-3xl font-extrabold tracking-tight text-ink">
                    v{latestRelease.version}
                  </span>
                  <span className="rounded-full bg-saffron px-3 py-0.5 text-xs font-bold tracking-wide text-paper uppercase">
                    Latest Release
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-ink-3">
                  Released on {latestRelease.date} · Android 10 or newer
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href={APP_DOWNLOAD.playStoreUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full bg-saffron px-7 py-3.5 font-display text-base font-bold text-paper shadow-[0_12px_28px_-8px_rgba(224,97,28,0.6)] transition-transform hover:-translate-y-0.5 hover:bg-ink"
                >
                  <span>Get on Google Play</span>
                </a>
                <a
                  href={APP_DOWNLOAD.apkUrl}
                  download={APP_DOWNLOAD.apkName}
                  className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-paper px-5 py-3.5 font-display text-sm font-bold text-ink transition-colors hover:border-ink hover:bg-ink hover:text-paper"
                >
                  <span>APK ({latestRelease.apkSize})</span>
                  <span>↓</span>
                </a>
              </div>
            </div>

            <h2 className="mt-6 font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {latestRelease.title}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-2">
              {latestRelease.summary}
            </p>

            {/* Structured Highlights */}
            <div className="mt-8 space-y-6 border-t border-line pt-6">
              {latestRelease.sections.map((sec) => (
                <div key={sec.category}>
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-saffron">
                    {sec.category}
                  </h3>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {sec.items.map((item) => (
                      <div
                        key={item.title}
                        className="rounded-xl border border-line bg-paper p-4 transition-colors hover:border-line-strong"
                      >
                        <h4 className="text-sm font-bold text-ink">{item.title}</h4>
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
        </section>

        {/* Prior Releases Archive */}
        <section className="space-y-10">
          <div className="border-b border-line pb-4">
            <h2 className="font-display text-xl font-bold tracking-tight text-ink">
              Previous Releases
            </h2>
            <p className="mt-1 text-xs text-ink-3">
              Historical changes, algorithm updates, and platform milestones.
            </p>
          </div>

          {RELEASES.filter((r) => !r.isLatest).map((rel) => (
            <article
              key={rel.version}
              id={`release-${rel.version}`}
              className="rounded-2xl border border-line bg-paper p-6 scroll-mt-24 transition-colors hover:border-line-strong"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-4">
                <div className="flex items-center gap-3">
                  <span className="font-display text-xl font-bold text-ink">
                    v{rel.version}
                  </span>
                  <span className="text-xs text-ink-3">·</span>
                  <time className="text-xs font-medium text-ink-3">{rel.date}</time>
                </div>
                <span className="rounded-md bg-paper-2 px-2.5 py-1 font-mono text-[11px] text-ink-2">
                  {rel.tag}
                </span>
              </div>

              <h3 className="mt-4 font-display text-lg font-bold text-ink">
                {rel.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-2">
                {rel.summary}
              </p>

              <div className="mt-5 space-y-4">
                {rel.sections.map((sec) => (
                  <div key={sec.category}>
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-ink-3">
                      {sec.category}
                    </h4>
                    <ul className="mt-2 space-y-2">
                      {sec.items.map((item) => (
                        <li key={item.title} className="text-xs leading-relaxed text-ink-2">
                          <strong className="font-semibold text-ink">{item.title}:</strong>{' '}
                          {item.description}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </article>
          ))}
        </section>

        {/* Footer info */}
        <div className="mt-16 rounded-2xl bg-paper-2 p-6 text-center text-xs text-ink-3">
          <p>
            BetterRoads is developed for Indian civic road accountability under{' '}
            <span className="font-semibold text-ink">{LEGAL.companyName}</span>.
          </p>
          <div className="mt-3 flex justify-center gap-4 font-medium text-ink-2">
            <a href="/app" className="link-underline">
              Download App
            </a>
            <a href="/terms" className="link-underline">
              Terms
            </a>
            <a href="/privacy" className="link-underline">
              Privacy
            </a>
            <a href="/map" className="link-underline">
              Public Map
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
