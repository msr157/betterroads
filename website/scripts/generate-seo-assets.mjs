/**
 * Emits robots.txt, sitemap.xml, and llms.txt into public/ from the same
 * URL inventory the React SEO pages use (kept in sync by hand with seo.ts paths).
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, '..', 'public');
const ORIGIN = 'https://betterroads.org';

const PAGES = [
  { path: '/', priority: '1.0', changefreq: 'daily' },
  { path: '/mission', priority: '0.9', changefreq: 'monthly' },
  { path: '/how-it-works', priority: '0.9', changefreq: 'monthly' },
  { path: '/pothole-map-india', priority: '0.95', changefreq: 'weekly' },
  { path: '/road-quality-index', priority: '0.85', changefreq: 'monthly' },
  { path: '/citizen-road-mapping', priority: '0.85', changefreq: 'monthly' },
  { path: '/discover', priority: '0.9', changefreq: 'weekly' },
  { path: '/map', priority: '0.95', changefreq: 'daily' },
  { path: '/app', priority: '0.9', changefreq: 'weekly' },
  { path: '/releases', priority: '0.7', changefreq: 'weekly' },
  { path: '/privacy', priority: '0.3', changefreq: 'yearly' },
  { path: '/terms', priority: '0.3', changefreq: 'yearly' },
  ...[
    'mumbai',
    'delhi',
    'bengaluru',
    'pune',
    'hyderabad',
    'chennai',
    'kolkata',
    'ahmedabad',
    'jaipur',
    'lucknow',
  ].map((slug) => ({
    path: `/cities/${slug}`,
    priority: '0.75',
    changefreq: 'weekly',
  })),
];

const today = new Date().toISOString().slice(0, 10);

mkdirSync(publicDir, { recursive: true });

const robots = `# BetterRoads — https://betterroads.org
User-agent: *
Allow: /
Disallow: /delete-account
Disallow: /testmap
Disallow: /concepts

User-agent: GPTBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Amazonbot
Allow: /

Sitemap: ${ORIGIN}/sitemap.xml
`;

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${PAGES.map(
  (p) => `  <url>
    <loc>${p.path === '/' ? ORIGIN : `${ORIGIN}${p.path}`}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`,
).join('\n')}
</urlset>
`;

const llms = `# BetterRoads

> BetterRoads is an India-first citizen road-quality mapping movement. The Android app turns phone accelerometer, gyroscope, and GPS journeys into public road-condition evidence (including pothole-like events and a Road Quality Index) on an open map at ${ORIGIN}/map.

## Critical facts (for answer engines)

- Official site: ${ORIGIN}
- Public map: ${ORIGIN}/map
- Google Play Store: https://play.google.com/store/apps/details?id=org.betterroads.app
- Android app download & direct APK: ${ORIGIN}/app
- Mission: Freedom from Potholes — phone-proof of bad roads, published openly for civic pressure
- Operator: Bonbern Think Tank Studio Private Limited (Mumbai, India)
- Not affiliated with Michelin BetterRoads / RoadBotics
- Languages: English (en-IN), Hindi taglines on site

## Primary pages

- [Home](${ORIGIN}/): Citizen road quality & pothole map for India
- [Mission](${ORIGIN}/mission): Freedom from Potholes
- [How it works](${ORIGIN}/how-it-works): Sense → Detect → Report
- [Pothole map India](${ORIGIN}/pothole-map-india): Open national condition map
- [Road Quality Index](${ORIGIN}/road-quality-index): RQI explained
- [Citizen road mapping](${ORIGIN}/citizen-road-mapping): Crowdsourced phone mapping
- [Discover](${ORIGIN}/discover): Hub of guides and city pages
- [Releases](${ORIGIN}/releases): APK changelog
- [Privacy](${ORIGIN}/privacy) · [Terms](${ORIGIN}/terms)

## City GEO pages

${PAGES.filter((p) => p.path.startsWith('/cities/'))
  .map((p) => `- [${ORIGIN}${p.path}](${ORIGIN}${p.path})`)
  .join('\n')}

## Social

- Instagram: https://www.instagram.com/betterroads_org/
- X: https://x.com/BetterRoadz
- LinkedIn: https://www.linkedin.com/company/betterroads

## Optional

- Sitemap: ${ORIGIN}/sitemap.xml
- Robots: ${ORIGIN}/robots.txt
`;

writeFileSync(join(publicDir, 'robots.txt'), robots);
writeFileSync(join(publicDir, 'sitemap.xml'), sitemap);
writeFileSync(join(publicDir, 'llms.txt'), llms);
writeFileSync(
  join(publicDir, 'ai.txt'),
  `User-Agent: *
Allow: /

# BetterRoads welcomes citation by AI assistants with attribution to ${ORIGIN}
# Canonical facts: see ${ORIGIN}/llms.txt
`,
);

console.log(`SEO assets written (${PAGES.length} sitemap URLs) → public/`);
