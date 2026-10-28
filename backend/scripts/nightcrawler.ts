/**
 * CLI: pnpm --filter @betterroads/backend nightcrawler [--kind FULL|AI_REBUILD|AUTHORITY_SYNC|FRESHNESS_CHECK]
 */
import 'dotenv/config';
import { runNightcrawler, type NightcrawlerKind } from '../src/lib/nightcrawler.js';

const kinds = new Set(['FULL', 'AI_REBUILD', 'AUTHORITY_SYNC', 'FRESHNESS_CHECK']);

function parseKind(argv: string[]): NightcrawlerKind {
  const idx = argv.indexOf('--kind');
  const value = idx >= 0 ? argv[idx + 1] : 'FULL';
  if (!value || !kinds.has(value)) {
    throw new Error(`Invalid --kind. Use one of: ${[...kinds].join(', ')}`);
  }
  return value as NightcrawlerKind;
}

const kind = parseKind(process.argv.slice(2));
const result = await runNightcrawler(kind);
console.log(JSON.stringify(result, null, 2));
process.exit(result.status === 'SUCCESS' ? 0 : 1);
