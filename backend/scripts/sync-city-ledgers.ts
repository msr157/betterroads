import 'dotenv/config';
import { syncCityLedgers } from '../src/civic/cityLedgerSync.js';
import { matchSegmentContracts } from '../src/civic/matchSegmentContracts.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is required. The value is not printed.');
  process.exit(1);
}

const run = async () => {
  const result = await syncCityLedgers(databaseUrl);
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
