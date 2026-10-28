import { useEffect } from 'react';
import {
  DEFAULT_OG_IMAGE,
  absoluteUrl,
  type SeoPageDef,
} from '@/lib/seo';

type Props = {
  title: string;
  description: string;
  path: string;
  image?: string;
  jsonLd?: object | object[];
  noindex?: boolean;
  geoPlacename?: string;
};

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.content = content;
}

function upsertLink(rel: string, href: string, extra?: Record<string, string>) {
  const selector = extra?.hreflang
    ? `link[rel="${rel}"][hreflang="${extra.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
  if (extra) {
    for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v);
  }
}

function upsertJsonLd(id: string, data: object | object[]) {
  let el = document.getElementById(id) as HTMLScriptElement | null;
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = id;
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify(data);
}

/** Client-side head manager for SPA routes (complements index.html defaults). */
export default function SeoHead({
  title,
  description,
  path,
  image = DEFAULT_OG_IMAGE,
  jsonLd,
  noindex = false,
  geoPlacename,
}: Props) {
  useEffect(() => {
    const url = absoluteUrl(path);
    document.title = title;
    upsertMeta('name', 'description', description);
    upsertMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large');
    upsertMeta('name', 'googlebot', noindex ? 'noindex' : 'index, follow');
    upsertMeta('name', 'theme-color', '#ffffff');
    upsertMeta('name', 'application-name', 'BetterRoads');
    upsertMeta('name', 'apple-mobile-web-app-title', 'BetterRoads');
    upsertMeta('name', 'geo.region', 'IN');
    if (geoPlacename) upsertMeta('name', 'geo.placename', geoPlacename);

    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:type', 'website');
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:image', image);
    upsertMeta('property', 'og:site_name', 'BetterRoads');
    upsertMeta('property', 'og:locale', 'en_IN');

    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', image);

    upsertLink('canonical', url);
    upsertLink('alternate', url, { hreflang: 'en-IN' });
    upsertLink('alternate', url, { hreflang: 'x-default' });

    if (jsonLd) upsertJsonLd('betterroads-jsonld', jsonLd);
  }, [title, description, path, image, jsonLd, noindex, geoPlacename]);

  return null;
}

export function SeoHeadFromPage({ page, jsonLd }: { page: SeoPageDef; jsonLd?: object }) {
  return (
    <SeoHead
      title={page.title}
      description={page.description}
      path={page.path}
      jsonLd={jsonLd}
      geoPlacename={page.geo?.placename}
    />
  );
}
