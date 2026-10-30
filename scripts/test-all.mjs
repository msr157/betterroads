import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, stdio: 'inherit' });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const tsxCli = [
  join(root, 'backend', 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  join(root, 'mobile', 'app', 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
].find(existsSync);

const tscCli = join(root, 'mobile', 'app', 'node_modules', 'typescript', 'bin', 'tsc');

console.log('▶ [1/5] Backend unit tests...');
run(process.execPath, [tsxCli, '--test', 'src/**/*.test.ts'], join(root, 'backend'));

console.log('▶ [2/5] Backend auth & SQL leak smoke guard...');
run(process.execPath, ['scripts/auth-smoke.mjs'], join(root, 'backend'));

if (existsSync(join(root, 'mobile', 'app', 'src'))) {
  console.log('▶ [3/5] Mobile TypeScript static typecheck...');
  run(process.execPath, [tscCli, '--noEmit'], join(root, 'mobile', 'app'));

  console.log('▶ [4/5] Mobile unit & responsive profile test suite...');
  run(process.execPath, [tsxCli, '--test', 'src/**/*.test.ts'], join(root, 'mobile', 'app'));
}

console.log('▶ [5/5] AI algorithm and inference test suite...');
const localPython = process.platform === 'win32'
  ? join(root, 'ai', '.venv', 'Scripts', 'python.exe')
  : join(root, 'ai', '.venv', 'bin', 'python');
run(existsSync(localPython) ? localPython : (process.platform === 'win32' ? 'python' : 'python3'), ['-m', 'pytest', 'ai/tests']);

console.log('\n======================================================');
console.log('✅ ALL TEST SUITES PASSED — BUILD & RELEASE READY');
console.log('======================================================\n');
