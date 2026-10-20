import 'dotenv/config';
import { syncAuthorities } from '../src/reference/sync.js';
import { syncPlaces } from '../src/reference/placesSync.js';
import { syncDistrictWorks } from '../src/reference/districtWorksSync.js';
import { syncFieldUnits } from '../src/reference/fieldUnitsSync.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is required. The value is not printed.');
  process.exit(1);
}

async function main() {
  console.log('[sync] starting authorities sync…');
  const authRes = await syncAuthorities(databaseUrl!);
  console.log('[sync] authorities:', JSON.stringify(authRes));

  console.log('[sync] starting LGD places sync…');
  const placesRes = await syncPlaces(databaseUrl!);
  console.log('[sync] places:', JSON.stringify(placesRes));

  console.log('[sync] starting PMGSY district works sync…');
  const worksRes = await syncDistrictWorks(databaseUrl!);
  console.log('[sync] district works:', JSON.stringify(worksRes));

  console.log('[sync] starting NHAI field units sync…');
  const unitsRes = await syncFieldUnits(databaseUrl!);
  console.log('[sync] field units:', JSON.stringify(unitsRes));

  const allOk = authRes.ok && placesRes.ok && worksRes.ok && unitsRes.ok;
  process.exit(allOk ? 0 : 1);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://redacted'));
  process.exit(1);
});
