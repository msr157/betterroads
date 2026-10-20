import 'dotenv/config';
import { syncAuthorities } from '../src/reference/sync.js';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL is required. The value is not printed.');
  process.exit(1);
}

syncAuthorities(databaseUrl).then((result) => {
  console.log(JSON.stringify({ ok: result.ok, rowsWritten: result.rowsWritten, error: result.error, sourceUrl: result.sourceUrl }));
  process.exit(result.ok ? 0 : 1);
}).catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(message.replace(/postgres(?:ql)?:\/\/\S+/gi, 'postgresql://redacted'));
  process.exit(1);
});
