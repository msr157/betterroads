import 'dotenv/config';
import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { CITY_LEDGERS } from '../src/civic/ledgerFields.js';
import { syncCityLedgers } from '../src/civic/cityLedgerSync.js';
import { matchSegmentContracts } from '../src/civic/matchSegmentContracts.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is required. The value is not printed.');
  process.exit(1);
}

const run = async () => {
  let cities = [...CITY_LEDGERS];
  const slugFilter = process.env.CITY_LEDGER_SLUGS?.split(',').map((s) => s.trim()).filter(Boolean);
  if (slugFilter?.length) cities = cities.filter((c) => slugFilter.includes(c.slug));
  const localDir = process.env.CITY_LEDGER_HTML_DIR?.trim();
  if (localDir) {
    const available = [];
    for (const c of cities) {
      try {
        await access(join(localDir, `${c.slug}.html`));
        available.push(c);
      } catch {
        console.error(JSON.stringify({ skip: c.slug, reason: 'missing local html' }));
      }
    }
    cities = available;
  }
  if (cities.length === 0) {
    console.error(JSON.stringify({ ok: false, error: 'No city ledgers selected to sync.' }));
    process.exit(1);
  }

  const result = await syncCityLedgers(databaseUrl, cities);
  console.log(
    JSON.stringify({
      ok: result.ok,
      cities: result.cities,
      error: result.error,
    }),
  );
  if (!result.ok) process.exit(1);

  const match = await matchSegmentContracts(databaseUrl);
  console.log(JSON.stringify({ matchOk: match.ok, linksWritten: match.linksWritten, matchError: match.error }));
  process.exit(match.ok ? 0 : 1);
};

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://redacted'));
  process.exit(1);
});
