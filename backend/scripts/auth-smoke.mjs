/**
 * Deploy-blocking auth surface smoke (no DB required for phone-route checks).
 * Run: node scripts/auth-smoke.mjs
 * Exit 1 on failure.
 */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const result = spawnSync(
  process.execPath,
  ['--import', 'tsx', '--test', 'src/lib/postgresErrors.test.ts', 'src/routes/mobileAuth.test.ts'],
  {
    cwd: root,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.DATABASE_URL ||
        'postgresql://postgres:postgres@127.0.0.1:5432/betterroads_test',
      NODE_ENV: 'test',
    },
    encoding: 'utf8',
  },
);

process.stdout.write(result.stdout || '');
process.stderr.write(result.stderr || '');

assert.equal(result.status, 0, 'Auth smoke tests failed');
console.log('auth-smoke: ok');
