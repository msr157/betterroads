/**
 * CLI: pnpm --filter @betterroads/backend nightcrawler [--kind FULL|AI_REBUILD|MAP_REFRESH|AUTHORITY_SYNC|FRESHNESS_CHECK]
 * Also bundled to dist/nightcrawler.cjs for docker exec on rogue-server.
 *
 * Daily split:
 *   - Host cron run-authority-sync.sh → who is responsible + road network
 *   - This binary MAP_REFRESH (or FULL) → dual-key map match + freshness
 */
import 'dotenv/config';
import { runNightcrawler, type NightcrawlerKind } from '../src/lib/nightcrawler.js';

const kinds = new Set(['FULL', 'AI_REBUILD', 'MAP_REFRESH', 'AUTHORITY_SYNC', 'FRESHNESS_CHECK']);

function parseKind(argv: string[]): NightcrawlerKind {
  const idx = argv.indexOf('--kind');
  const value = idx >= 0 ? argv[idx + 1] : 'FULL';
  if (!value || !kinds.has(value)) {
    throw new Error(`Invalid --kind. Use one of: ${[...kinds].join(', ')}`);
  }
  return value as NightcrawlerKind;
}

async function main(): Promise<void> {
  const kind = parseKind(process.argv.slice(2));
  const result = await runNightcrawler(kind);
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.status === 'SUCCESS' ? 0 : 1);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
