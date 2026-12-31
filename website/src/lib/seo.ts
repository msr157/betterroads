/**
 * BetterRoads SEO / GEO / AEO source of truth.
 * Titles, descriptions, FAQs, city landings, and JSON-LD all derive from here.
 */

import { APP_DOWNLOAD, LEGAL, SITE, SOCIALS, STEPS } from '@/lib/constants';

export const SITE_ORIGIN = SITE.url;
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;

/** Primary keyword clusters — used in copy and llms.txt, not stuffed into meta. */
export const KEYWORD_CLUSTERS = {
  brand: ['BetterRoads', 'Better Roads India', 'betterroads.org', 'Freedom from Potholes'],
  problem: [
    'pothole map India',
    'bad roads India',
    'road condition map India',
    'report potholes India',
  ],
  product: [
    'citizen road mapping',
    'crowdsourced road quality',
    'phone accelerometer road quality',
    'Road Quality Index RQI',
    'open road data India',
  ],
  action: [
    'download BetterRoads APK',
    'Android road quality app India',
    'public pothole map',
  ],
} as const;

export type SeoPageDef = {
  path: string;
  title: string;
  description: string;
  /** Short eyebrow above H1 */
  eyebrow: string;
  h1: string;
  /** Opening definitional paragraph — critical for AEO/LLM citation */
  lead: string;
  sections: Array<{ heading: string; body: string[]; bullets?: string[] }>;
  faqs?: Array<{ q: string; a: string }>;
  related?: string[];
  /** Optional city geo enrichment */
  geo?: { city: string; region: string; placename: string };
  priority: number;
  changefreq: 'daily' | 'weekly' | 'monthly';
};

const RELATED_CORE = ['/mission', '/how-it-works', '/pothole-map-india', '/road-quality-index', '/map', '/app'];

export const GLOBAL_FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'What is BetterRoads?',
    a: 'BetterRoads is a citizen road-quality mapping movement for India. The Android app turns ordinary phone motion and GPS into evidence of roughness, bumps, and pothole-like jolts, then publishes accepted journeys on an open public map so residents, journalists, and authorities can see road condition over time.',
  },
  {
    q: 'How does BetterRoads detect potholes without special hardware?',
    a: 'While you travel with the phone securely mounted and the app recording, on-device scoring reads accelerometer, gyroscope, and GPS signals. Repeated journeys help separate likely road damage from consistent infrastructure such as speed breakers. No extra sensors or detours are required.',
  },
  {
    q: 'Is BetterRoads free and open for citizens?',
    a: 'Yes. Citizens can download the Android app, contribute journeys, and explore the public map at betterroads.org/map. The initiative is operated by Bonbern Think Tank Studio Private Limited as a civic project focused on accountability, not closed proprietary road data.',
  },
  {
    q: 'How is BetterRoads different from Michelin BetterRoads or other commercial road maps?',
    a: 'BetterRoads (betterroads.org) is an India-first citizen movement that publishes open road-condition evidence from phones. It is not Michelin’s commercial BetterRoads / RoadBotics product. Our map, APK, and civic framing are built for public accountability in Indian cities and highways.',
  },
  {
    q: 'What is the Road Quality Index (RQI)?',
    a: 'RQI is BetterRoads’ published road-condition score derived from accepted citizen journeys. Segments on the public map show relative roughness and hazard evidence so people can compare stretches over time instead of relying only on anecdotes.',
  },
  {
    q: 'Do I need an account to explore the map?',
    a: 'You can explore the public map in the browser without recording. Contributing journeys uses the Android app with optional guest or signed-in identity so uploads can be attributed safely and abuse can be limited.',
  },
  {
    q: 'Where can I download the BetterRoads Android app?',
    a: `Get Better Roads on Google Play (https://play.google.com/store/apps/details?id=org.betterroads.app) or download the latest direct APK (v${APP_DOWNLOAD.version}) at betterroads.org/app for ${APP_DOWNLOAD.requirement}. Release notes live at betterroads.org/releases.`,
  },
  {
    q: 'Who operates BetterRoads and where are you based?',
    a: `Better Roads is a civic initiative operated by ${LEGAL.companyName} (CIN ${LEGAL.cin}), registered in Mumbai, Maharashtra, India. Privacy contact: ${LEGAL.privacyEmail}.`,
  },
];

function cityPage(
  slug: string,
  city: string,
  region: string,
  localAngle: string,
  localBullets: string[],
): SeoPageDef {
  return {
    path: `/cities/${slug}`,
    title: `${city} pothole & road quality map | BetterRoads India`,
    description: `Explore citizen-mapped road quality in ${city}. BetterRoads turns phone journeys into an open pothole and roughness map for ${city}, ${region}.`,
    eyebrow: `${city} · Civic map`,
    h1: `${city} road quality & pothole map`,
    lead: `BetterRoads is building an open, citizen-powered road quality map for ${city}. ${localAngle}`,
    sections: [
      {
        heading: `Why ${city} needs public road evidence`,
        body: [
          `Complaints about broken stretches in ${city} are common; durable public evidence is not. BetterRoads lets residents contribute journeys so roughness and pothole-like events accumulate on a shared map instead of vanishing in private chats.`,
          `Authorities, RWAs, journalists, and ward offices can then point to the same published record — condition over time, not a one-off photo.`,
        ],
        bullets: localBullets,
      },
      {
        heading: 'How to contribute from your commute',
        body: [
          'Download the Android app, mount your phone securely, start a journey, and drive or ride your normal routes. Accepted uploads update the India-wide public map, including corridors that pass through your city.',
        ],
      },
      {
        heading: 'Open map, not a closed dashboard',
        body: [
          `The BetterRoads public panel at /map is meant for everyone who cares about ${city}’s roads — not only fleet operators. Overlaying civic pressure with open condition data is the point of the movement.`,
        ],
      },
    ],
    faqs: [
      {
        q: `Does BetterRoads already cover all of ${city}?`,
        a: `Coverage grows with contributors. Early maps are densest where citizens record journeys. Recording your daily routes in ${city} is the fastest way to fill gaps on arterial roads and neighbourhood streets.`,
      },
      {
        q: `How do I see ${city} on the BetterRoads map?`,
        a: `Open betterroads.org/map, pan to ${city}, and inspect road segments and hazard evidence. Download the app from betterroads.org/app to contribute new journeys.`,
      },
    ],
    related: [`/pothole-map-india`, `/road-quality-index`, `/how-it-works`, `/map`, `/app`, `/discover`],
    geo: { city, region, placename: `${city}, ${region}, India` },
    priority: 0.75,
    changefreq: 'weekly',
  };
}

export const SEO_PAGES: SeoPageDef[] = [
  {
    path: '/',
    title: 'BetterRoads — Citizen road quality & pothole map for India',
    description:
      'BetterRoads turns your phone into proof of India’s road condition. Crowdsourced journeys build an open pothole and Road Quality Index map — Freedom from Potholes.',
    eyebrow: 'Civic movement · India',
    h1: 'BetterRoads — victory over potholes',
    lead: SITE.mission,
    sections: [],
    faqs: GLOBAL_FAQS,
    related: RELATED_CORE,
    priority: 1,
    changefreq: 'daily',
  },
  {
    path: '/mission',
    title: 'Our mission — Freedom from Potholes | BetterRoads',
    description:
      'BetterRoads redesigns the civic environment with tech and behavioural science: phone-proof of bad roads, published openly, so pressure replaces forgotten complaints.',
    eyebrow: 'Mission',
    h1: 'Freedom from Potholes',
    lead: 'In 1947 we won a country. BetterRoads exists so citizens can take back readable, accountable streets — with proof that cannot be shrugged off.',
    sections: [
      {
        heading: 'The problem we refuse to normalise',
        body: [
          'India’s roads stay broken when evidence stays private. Promises recycle; contractors get paid; residents stop complaining because nothing public ever sticks.',
          SITE.provocation,
        ],
      },
      {
        heading: 'Our method',
        body: [
          SITE.methodline,
          'Sense on the phone. Detect roughness and hazard-like events. Report onto an open map where condition and, over time, maintenance accountability can be examined together.',
        ],
        bullets: STEPS.map((s) => `${s.title}: ${s.body}`),
      },
      {
        heading: 'Who this is for',
        body: [
          'Commuters who are done with dead-end complaints. Civic groups and journalists who need a shared record. Engineers and officials who want citizen signal alongside inspections.',
        ],
      },
    ],
    faqs: GLOBAL_FAQS.slice(0, 4),
    related: RELATED_CORE,
    priority: 0.9,
    changefreq: 'monthly',
  },
  {
    path: '/how-it-works',
    title: 'How BetterRoads works — phone to public road map',
    description:
      'Mount your phone, record a journey, and help map India’s road quality. Learn how BetterRoads turns accelerometer and GPS signals into an open citizen map.',
    eyebrow: 'How it works',
    h1: 'From phone motion to public proof',
    lead: 'BetterRoads is built so ordinary travel becomes civic evidence: sense on device, detect road signal, report to the open map.',
    sections: ([
      ...STEPS.map((s) => ({
        heading: `${s.index} · ${s.title} — ${s.kicker}`,
        body: [s.body],
      })),
      {
        heading: 'What you need',
        body: [
          `${APP_DOWNLOAD.requirement}. A securely mounted phone. Normal roads — no survey detour required.`,
          'Explore results anytime on the public map; download the app when you are ready to contribute.',
        ],
      },
    ] as Array<{ heading: string; body: string[]; bullets?: string[] }>),
    faqs: [GLOBAL_FAQS[1], GLOBAL_FAQS[5], GLOBAL_FAQS[6]],
    related: ['/app', '/map', '/road-quality-index', '/pothole-map-india', '/mission'],
    priority: 0.9,
    changefreq: 'monthly',
  },
  {
    path: '/pothole-map-india',
    title: 'Pothole map India — open citizen road condition map | BetterRoads',
    description:
      'India’s open pothole and roughness map built from citizen phone journeys. Explore BetterRoads’ public panel and contribute evidence from your commute.',
    eyebrow: 'India map',
    h1: 'Open pothole & road condition map for India',
    lead: 'BetterRoads publishes a public road-quality map so potholes and rough stretches are not trapped in private photos. Citizen journeys accumulate into a shared national picture.',
    sections: [
      {
        heading: 'Why a public pothole map matters',
        body: [
          'Viral videos fade. A map that updates with accepted journeys becomes a reference residents, media, and officials can reopen next month.',
          'We focus on India-first coverage: cities, highways, and the corridors people actually ride every day.',
        ],
        bullets: [
          'Crowdsourced signal from Android journeys',
          'Open browser map at betterroads.org/map',
          'Built for accountability, not a closed fleet-only dashboard',
        ],
      },
      {
        heading: 'Not a commercial “BetterRoads” brand confusion',
        body: [
          'Search results often mix Michelin’s BetterRoads / RoadBotics product with our civic project. We are betterroads.org — Freedom from Potholes — an India citizen movement with a free public map and Android APK.',
        ],
      },
    ],
    faqs: [GLOBAL_FAQS[0], GLOBAL_FAQS[3], GLOBAL_FAQS[4]],
    related: ['/cities/mumbai', '/cities/delhi', '/cities/bengaluru', '/map', '/app', '/discover'],
    priority: 0.95,
    changefreq: 'weekly',
  },
  {
    path: '/road-quality-index',
    title: 'Road Quality Index (RQI) explained | BetterRoads',
    description:
      'Understand BetterRoads’ Road Quality Index — how citizen journeys become segment scores on India’s open road condition map.',
    eyebrow: 'RQI',
    h1: 'Road Quality Index (RQI)',
    lead: 'RQI is how BetterRoads turns many accepted journeys into a readable condition score on each mapped road segment.',
    sections: [
      {
        heading: 'What RQI represents',
        body: [
          'Each accepted journey contributes motion and location evidence. Aggregated over repeat passes, segments show relative roughness and hazard density instead of a single unverifiable claim.',
        ],
      },
      {
        heading: 'How to read the public map',
        body: [
          'Open the map, inspect segment colouring and hotspot evidence, and compare corridors over time. RQI is a civic signal — pair it with local knowledge and official inspections, never as a sole legal determination.',
        ],
      },
      {
        heading: 'Help the index get better',
        body: [
          'Dense, honest journeys beat sparse one-offs. Record regular routes, keep the phone mounted, and let repeat coverage separate damage from fixed infrastructure.',
        ],
      },
    ],
    faqs: [GLOBAL_FAQS[4], GLOBAL_FAQS[1]],
    related: ['/how-it-works', '/pothole-map-india', '/map', '/app'],
    priority: 0.85,
    changefreq: 'monthly',
  },
  {
    path: '/citizen-road-mapping',
    title: 'Citizen road mapping with your phone | BetterRoads India',
    description:
      'Crowdsourced road mapping for India: use your Android phone to record journeys and publish road quality evidence on BetterRoads’ open map.',
    eyebrow: 'Citizens',
    h1: 'Citizen road mapping — no special hardware',
    lead: 'If you can mount a phone and travel, you can help map India’s roads. BetterRoads is crowdsourced civic infrastructure: more contributors, clearer public evidence.',
    sections: [
      {
        heading: 'Designed for real commutes',
        body: [
          'You do not need a survey car. Secure the phone, start a journey in the app, and drive or ride as usual. On-device scoring and server-side quality gates keep the public map from filling with noise.',
        ],
      },
      {
        heading: 'Privacy-aware contribution',
        body: [
          'Read the Privacy Policy for what we collect and why. Identity options exist so uploads can be protected from abuse while keeping the civic map usable.',
        ],
      },
    ],
    faqs: [GLOBAL_FAQS[0], GLOBAL_FAQS[5], GLOBAL_FAQS[7]],
    related: RELATED_CORE,
    priority: 0.85,
    changefreq: 'monthly',
  },
  {
    path: '/discover',
    title: 'Discover BetterRoads — guides, cities, and the open map',
    description:
      'Hub for BetterRoads guides: mission, how it works, India pothole map, RQI, city pages, app download, and releases.',
    eyebrow: 'Discover',
    h1: 'Discover BetterRoads',
    lead: 'Start here for every major BetterRoads topic — mission, method, India map, city coverage, and the Android app.',
    sections: [],
    related: RELATED_CORE,
    priority: 0.9,
    changefreq: 'weekly',
  },
  cityPage('mumbai', 'Mumbai', 'Maharashtra', 'From coastal arterials to inland neighbourhood lanes, Mumbai’s roughness is legendary — and under-documented in one open place.', [
    'Western & eastern express corridors',
    'Island city and suburbs where monsoon damage repeats',
    'Last-mile lanes RWAs actually fight over',
  ]),
  cityPage('delhi', 'Delhi', 'Delhi NCR', 'Delhi NCR moves millions daily across stretch-patched arterials. An open condition map gives residents a shared reference beyond seasonal outrage.', [
    'Ring roads and radial arterials',
    'NCR commute belts into Noida, Gurugram, and Ghaziabad',
    'Ward-level stretches that resurface in every election cycle',
  ]),
  cityPage('bengaluru', 'Bengaluru', 'Karnataka', 'Bengaluru’s IT corridors and inner roads share one complaint language. BetterRoads aims to replace rumor with repeatable journey evidence.', [
    'ORR and major IT park approaches',
    'Inner-city lakeside and market roads',
    'Monsoon failure points that return yearly',
  ]),
  cityPage('pune', 'Pune', 'Maharashtra', 'Pune’s fast growth outruns maintenance narratives. Citizen journeys can show where roughness clusters before the next patch cycle.', [
    'City–IT park commute spines',
    'Old city and expanding suburbs',
    'Highway approaches into the metro region',
  ]),
  cityPage('hyderabad', 'Hyderabad', 'Telangana', 'Hyderabad’s outer rings and inner historic roads need the same open evidence standard — phone-proof, not only press conferences.', [
    'ORR and IT corridor approaches',
    'Old city and tank-bund adjacent roads',
    'Emerging western and northern suburbs',
  ]),
  cityPage('chennai', 'Chennai', 'Tamil Nadu', 'Chennai’s coastal weather and heavy corridors punish asphalt. A public map helps track which stretches stay rough after repairs.', [
    'IT corridor and beach road approaches',
    'Interior arterial junctions',
    'Suburban links that flood and fail together',
  ]),
  cityPage('kolkata', 'Kolkata', 'West Bengal', 'Kolkata’s dense fabric hides chronic rough patches in plain sight. Citizen mapping makes them comparable across neighbourhoods.', [
    'North–south arterial spines',
    'Howrah-side approaches',
    'Neighbourhood roads that never trend on social media',
  ]),
  cityPage('ahmedabad', 'Ahmedabad', 'Gujarat', 'Ahmedabad’s rapid expansion creates new rough edges beside polished corridors. Open RQI evidence keeps both visible.', [
    'SG Highway and ring approaches',
    'Old city densification zones',
    'Industrial commute belts',
  ]),
  cityPage('jaipur', 'Jaipur', 'Rajasthan', 'Jaipur’s heritage core and newer townships deserve the same measurable road standard — published, not whispered.', [
    'Pink City approach roads',
    'Civil lines and newer sectors',
    'Highway entries that set the first impression of the city',
  ]),
  cityPage('lucknow', 'Lucknow', 'Uttar Pradesh', 'Lucknow’s growing metro footprint still leans on anecdote for road condition. BetterRoads invites commute-proof onto a public map.', [
    'Gomti Nagar and emerging IT belts',
    'Old city connectors',
    'Airport and highway approach roads',
  ]),
];

export const INDEXABLE_PATHS = [
  '/',
  '/mission',
  '/how-it-works',
  '/pothole-map-india',
  '/road-quality-index',
  '/citizen-road-mapping',
  '/discover',
  '/map',
  '/app',
  '/releases',
  '/privacy',
  '/terms',
  ...SEO_PAGES.filter((p) => p.path.startsWith('/cities/')).map((p) => p.path),
] as const;

export function pageByPath(path: string): SeoPageDef | undefined {
  const normalised = path.replace(/\/+$/, '') || '/';
  return SEO_PAGES.find((p) => p.path === normalised);
}

export function absoluteUrl(path: string): string {
  if (path === '/') return String(SITE_ORIGIN);
  return `${SITE_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}

export function buildOrganizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'NGO',
    name: SITE.name,
    alternateName: ['Better Roads', 'BetterRoads India'],
    url: SITE_ORIGIN,
    logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
    description: SITE.mission,
    email: LEGAL.contactEmail,
    foundingLocation: {
      '@type': 'Place',
      name: 'Mumbai, Maharashtra, India',
    },
    address: {
      '@type': 'PostalAddress',
      streetAddress: LEGAL.registeredAddress,
      addressLocality: 'Mumbai',
      addressRegion: 'Maharashtra',
      postalCode: '400088',
      addressCountry: 'IN',
    },
    sameAs: SOCIALS.map((s) => s.href),
    parentOrganization: {
      '@type': 'Organization',
      name: LEGAL.companyName,
      identifier: LEGAL.cin,
    },
  };
}

export function buildWebSiteJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: SITE_ORIGIN,
    description: SITE.mission,
    inLanguage: ['en-IN', 'hi-IN'],
    publisher: { '@type': 'Organization', name: SITE.name, url: SITE_ORIGIN },
  };
}

export function buildSoftwareJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'BetterRoads',
    operatingSystem: 'Android',
    applicationCategory: 'LifestyleApplication',
    offer: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
    softwareVersion: APP_DOWNLOAD.version,
    downloadUrl: APP_DOWNLOAD.playStoreUrl,
    installUrl: APP_DOWNLOAD.playStoreUrl,
    sameAs: APP_DOWNLOAD.playStoreUrl,
    description:
      'Android app for citizen road-quality mapping in India — record journeys and help build the open pothole map.',
  };
}

export function buildFaqJsonLd(faqs: Array<{ q: string; a: string }>) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}

export function buildBreadcrumbJsonLd(path: string, title: string) {
  const items: Array<{ '@type': string; position: number; name: string; item: string }> = [
    { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_ORIGIN },
  ];
  if (path !== '/') {
    items.push({
      '@type': 'ListItem',
      position: 2,
      name: title,
      item: absoluteUrl(path),
    });
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items,
  };
}

export function buildPageJsonLd(page: SeoPageDef) {
  const graph: object[] = [
    buildOrganizationJsonLd(),
    buildWebSiteJsonLd(),
    buildBreadcrumbJsonLd(page.path, page.h1),
  ];
  if (page.path === '/app' || page.path === '/how-it-works' || page.path === '/') {
    graph.push(buildSoftwareJsonLd());
  }
  if (page.faqs?.length) graph.push(buildFaqJsonLd(page.faqs));
  if (page.geo) {
    graph.push({
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: page.geo.placename,
      address: {
        '@type': 'PostalAddress',
        addressLocality: page.geo.city,
        addressRegion: page.geo.region,
        addressCountry: 'IN',
      },
    });
  }
  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
