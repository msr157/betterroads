import { useEffect } from 'react';
import { SITE, LEGAL, SOCIALS } from '@/lib/constants';
import {
  SEO_PAGES,
  buildPageJsonLd,
  pageByPath,
  type SeoPageDef,
} from '@/lib/seo';
import { SeoHeadFromPage } from '@/components/seo/SeoHead';

function RelatedLinks({ paths }: { paths: string[] }) {
  const pages = paths
    .map((p) => pageByPath(p) || SEO_PAGES.find((x) => x.path === p))
    .filter(Boolean) as SeoPageDef[];

  const extras = paths
    .filter((p) => !pageByPath(p))
    .map((p) => {
      const labels: Record<string, string> = {
        '/map': 'Public road quality map',
        '/app': 'Download Android app',
        '/releases': 'Release notes',
        '/privacy': 'Privacy Policy',
        '/terms': 'Terms of Service',
        '/discover': 'Discover hub',
      };
      return labels[p] ? { path: p, label: labels[p] } : null;
    })
    .filter(Boolean) as Array<{ path: string; label: string }>;

  return (
    <nav aria-label="Related BetterRoads pages" className="mt-14 border-t border-line pt-8">
      <p className="eyebrow mb-4">Continue exploring</p>
      <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6 sm:gap-y-2">
        {pages.map((p) => (
          <li key={p.path}>
            <a href={p.path} className="link-underline text-sm font-medium text-ink-2 hover:text-ink">
              {p.h1}
            </a>
          </li>
        ))}
        {extras.map((e) => (
          <li key={e.path}>
            <a href={e.path} className="link-underline text-sm font-medium text-ink-2 hover:text-ink">
              {e.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function SeoArticle({ page }: { page: SeoPageDef }) {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page.path]);

  const jsonLd = buildPageJsonLd(page);
  const faqs = page.faqs ?? [];

  return (
    <div className="min-h-viewport bg-paper text-ink">
      <SeoHeadFromPage page={page} jsonLd={jsonLd} />

      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-ink">
            {SITE.wordmark}
            <span className="text-saffron">.</span>
          </a>
          <div className="flex items-center gap-4 text-sm">
            <a href="/discover" className="link-underline font-medium text-ink-2 hover:text-ink">
              Discover
            </a>
            <a href="/map" className="link-underline font-medium text-ink-2 hover:text-ink">
              Map
            </a>
            <a href="/app" className="font-semibold text-saffron hover:text-ink">
              Get app
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
        <p className="eyebrow mb-4">{page.eyebrow}</p>
        <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink">
          {page.h1}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-2">{page.lead}</p>

        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="/app"
            className="rounded-full bg-saffron px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-ink"
          >
            Download the app
          </a>
          <a
            href="/map"
            className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-saffron"
          >
            Open public map
          </a>
        </div>

        <div className="legal-prose mt-12">
          {page.sections.map((section) => (
            <section key={section.heading} className="mb-10">
              <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3 text-[0.975rem] leading-relaxed text-ink-2">
                {section.body.map((para) => (
                  <p key={para.slice(0, 48)}>{para}</p>
                ))}
                {section.bullets && section.bullets.length > 0 && (
                  <ul>
                    {section.bullets.map((b) => (
                      <li key={b.slice(0, 48)}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          ))}

          {faqs.length > 0 && (
            <section className="mb-10">
              <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                Frequently asked questions
              </h2>
              <div className="mt-6 space-y-6">
                {faqs.map((f) => (
                  <div key={f.q}>
                    <h3 className="font-display text-base font-bold text-ink sm:text-lg">{f.q}</h3>
                    <p className="mt-2 text-[0.975rem] leading-relaxed text-ink-2">{f.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {page.related && page.related.length > 0 && <RelatedLinks paths={page.related} />}

        <div className="mt-16 border-t border-line pt-8">
          <p className="text-sm text-ink-3">
            © {new Date().getFullYear()} {LEGAL.companyName}. BetterRoads · Made in India.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {SOCIALS.map((s) => (
              <a
                key={s.label}
                href={s.href}
                target="_blank"
                rel="noreferrer"
                className="link-underline text-ink-2 hover:text-ink"
              >
                {s.label}
              </a>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

export function DiscoverHub() {
  const page = pageByPath('/discover')!;
  const hubs = SEO_PAGES.filter((p) => !p.path.startsWith('/cities/') && p.path !== '/discover' && p.path !== '/');
  const cities = SEO_PAGES.filter((p) => p.path.startsWith('/cities/'));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-viewport bg-paper text-ink">
      <SeoHeadFromPage page={page} jsonLd={buildPageJsonLd(page)} />

      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-6">
          <a href="/" className="font-display text-lg font-bold tracking-tight text-ink">
            {SITE.wordmark}
            <span className="text-saffron">.</span>
          </a>
          <a href="/app" className="text-sm font-semibold text-saffron hover:text-ink">
            Get app
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
        <p className="eyebrow mb-4">{page.eyebrow}</p>
        <h1 className="font-display text-[clamp(2rem,5vw,3.25rem)] font-extrabold leading-[1.02] tracking-[-0.03em]">
          {page.h1}
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-2">{page.lead}</p>

        <section className="mt-12">
          <h2 className="font-display text-xl font-bold">Guides</h2>
          <ul className="mt-5 space-y-4">
            {hubs.map((p) => (
              <li key={p.path} className="border-b border-line pb-4">
                <a href={p.path} className="group block">
                  <span className="font-display text-lg font-bold text-ink group-hover:text-saffron">
                    {p.h1}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-ink-2">{p.description}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="font-display text-xl font-bold">City road maps</h2>
          <p className="mt-2 text-sm text-ink-2">
            GEO landings for major Indian metros — same open map, local civic framing.
          </p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {cities.map((p) => (
              <li key={p.path}>
                <a
                  href={p.path}
                  className="block rounded-xl border border-line px-4 py-3 transition-colors hover:border-saffron"
                >
                  <span className="font-display font-bold text-ink">{p.geo?.city}</span>
                  <span className="mt-0.5 block text-xs text-ink-3">{p.geo?.region}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-14 flex flex-wrap gap-3">
          <a href="/map" className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper">
            Public map
          </a>
          <a href="/app" className="rounded-full bg-saffron px-5 py-2.5 text-sm font-semibold text-paper">
            Download app
          </a>
          <a href="/releases" className="rounded-full border border-line-strong px-5 py-2.5 text-sm font-semibold">
            Releases
          </a>
        </section>
      </main>
    </div>
  );
}
