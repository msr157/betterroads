import '@/index.css';
import { Suspense, lazy } from 'react';
import WaitlistProvider from '@/components/providers/WaitlistProvider';
import Landing from '@/components/landing/Landing';
import Terms from '@/components/legal/Terms';
import Privacy from '@/components/legal/Privacy';
import AppDownload from '@/components/app/AppDownload';
import ReleasesPage from '@/components/app/ReleasesPage';
import DeleteAccount from '@/components/legal/DeleteAccount';
import FeedbackWidget from '@/components/FeedbackWidget';
import SeoArticle, { DiscoverHub } from '@/components/seo/SeoArticle';
import SeoHead from '@/components/seo/SeoHead';
import {
  GLOBAL_FAQS,
  buildFaqJsonLd,
  buildOrganizationJsonLd,
  buildPageJsonLd,
  buildSoftwareJsonLd,
  buildWebSiteJsonLd,
  pageByPath,
} from '@/lib/seo';

// Lazy — maplibre-gl is heavy and must not bloat the landing-page bundle.
const MapPage = lazy(() => import('@/components/map/MapPage'));
const TestMapLab = lazy(() => import('@/components/map/TestMapLab'));
const DriverGuide = lazy(() => import('@/components/guide/DriverGuide'));
const conceptsEnabled = import.meta.env.VITE_ENABLE_CONCEPTS === 'true';
const Concepts = conceptsEnabled
  ? lazy(() => import('@/components/concepts/Concepts'))
  : null;

const HOME = pageByPath('/')!;

export default function App() {
  // Minimal path-based routing — teaser, legal pages, app download, SEO guides,
  // and the public panel. nginx serves index.html for every path (SPA fallback).
  const path = window.location.pathname.replace(/\/+$/, '') || '/';

  if (conceptsEnabled && Concepts && path.startsWith('/concepts')) {
    return (
      <Suspense fallback={<div className="flex h-viewport items-center justify-center bg-[#11100e] text-[#f4ead8]">Preparing concepts…</div>}>
        <Concepts path={path} />
      </Suspense>
    );
  }

  if (path === '/guide' || path === '/how-to-use') {
    return (
      <Suspense fallback={<div className="flex h-viewport items-center justify-center bg-paper text-ink">Loading guide…</div>}>
        <DriverGuide />
      </Suspense>
    );
  }
  if (path === '/terms') return <Terms />;
  if (path === '/privacy') return <Privacy />;
  if (path === '/delete-account') return <DeleteAccount />;
  if (path === '/app') {
    return (
      <>
        <SeoHead
          title="Download BetterRoads on Google Play & Android APK | Citizen road map India"
          description="Install Better Roads from Google Play or download the Android APK to record road-quality journeys and help build India’s open pothole map."
          path="/app"
          jsonLd={[buildOrganizationJsonLd(), buildSoftwareJsonLd()]}
        />
        <AppDownload />
      </>
    );
  }
  if (path === '/releases') {
    return (
      <>
        <SeoHead
          title="BetterRoads releases and changelog"
          description="BetterRoads Android release notes — versions, fixes, and download links for the citizen road-quality app."
          path="/releases"
        />
        <ReleasesPage />
      </>
    );
  }
  if (path === '/discover') return <DiscoverHub />;

  const seoPage = pageByPath(path);
  if (seoPage && path !== '/') return <SeoArticle page={seoPage} />;

  if (import.meta.env.DEV && path === '/testmap') {
    return (
      <Suspense fallback={<div className="flex h-viewport items-center justify-center bg-[#f4f1ea] text-[#161511]">Preparing map concepts…</div>}>
        <TestMapLab />
      </Suspense>
    );
  }
  if (path === '/map') {
    return (
      <>
        <SeoHead
          title="Public road quality map India | BetterRoads"
          description="Explore BetterRoads’ open citizen road-quality and pothole map for India — Road Quality Index segments and hazard evidence from phone journeys."
          path="/map"
          jsonLd={[buildOrganizationJsonLd(), buildWebSiteJsonLd(), buildFaqJsonLd(GLOBAL_FAQS.slice(0, 4))]}
        />
        <Suspense
          fallback={
            <div className="flex h-viewport items-center justify-center bg-paper">
              <p className="eyebrow animate-pulse">Loading map…</p>
            </div>
          }
        >
          <MapPage />
        </Suspense>
      </>
    );
  }

  return (
    <WaitlistProvider>
      <SeoHead
        title={HOME.title}
        description={HOME.description}
        path="/"
        jsonLd={buildPageJsonLd(HOME)}
      />
      <main id="top">
        <Landing seoSlot={<HomeSeoStrip />} />
      </main>
      <FeedbackWidget />
    </WaitlistProvider>
  );
}

/** Indexable definitional + FAQ block below the hero for crawlers and AEO. */
function HomeSeoStrip() {
  return (
    <section
      aria-label="About BetterRoads"
      className="landing-seo border-t border-black/10 px-6 py-16 sm:px-10"
    >
      <div className="mx-auto max-w-3xl">
        <p className="eyebrow mb-3">About</p>
        <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          Citizen road mapping for India
        </h2>
        <p className="mt-4 text-base leading-relaxed text-ink-2">{HOME.lead}</p>
        <p className="mt-3 text-base leading-relaxed text-ink-2">
          Explore the{' '}
          <a href="/map" className="link-underline font-medium text-saffron">
            public pothole and road quality map
          </a>
          , read the{' '}
          <a href="/mission" className="link-underline font-medium text-saffron">
            mission
          </a>
          , or{' '}
          <a href="/app" className="link-underline font-medium text-saffron">
            download the Android app
          </a>
          .
        </p>

        <ul className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {[
            ['/how-it-works', 'How it works'],
            ['/pothole-map-india', 'Pothole map India'],
            ['/road-quality-index', 'Road Quality Index'],
            ['/citizen-road-mapping', 'Citizen mapping'],
            ['/discover', 'All guides & cities'],
          ].map(([href, label]) => (
            <li key={href}>
              <a href={href} className="link-underline text-ink-2 hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ul>

        <div className="mt-12 space-y-6">
          <h3 className="font-display text-lg font-bold">Frequently asked</h3>
          {GLOBAL_FAQS.slice(0, 5).map((f) => (
            <div key={f.q}>
              <h4 className="font-display text-base font-semibold text-ink">{f.q}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{f.a}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
