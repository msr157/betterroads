import 'dotenv/config';
import { syncRoadNetwork } from '../src/reference/importOsmRoads.js';

const databaseUrl = process.env.DATABASE_URL;
const pbfPath = process.env.OSM_PBF;
if (!databaseUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
if (!pbfPath) {
  console.error('OSM_PBF is required');
  process.exit(1);
}

syncRoadNetwork(databaseUrl, pbfPath).then((result) => {
  console.log(JSON.stringify({ ok: result.ok, rowsWritten: result.rowsWritten, error: result.error, sourceUrl: result.sourceUrl }));
  if (!result.ok) process.exit(1);
}).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Road import failed';
  console.log(JSON.stringify({ ok: false, rowsWritten: 0, error: message.replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://redacted'), sourceUrl: '' }));
  process.exit(1);
});
