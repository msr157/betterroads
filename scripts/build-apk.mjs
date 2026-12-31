import { existsSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, 'mobile', 'app');

console.log('▶ Pre-flight verification: running mobile typecheck and test suite...');
const tscCli = join(app, 'node_modules', 'typescript', 'bin', 'tsc');
const tsxCli = [
  join(root, 'backend', 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  join(app, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
].find(existsSync);

const typecheck = spawnSync(process.execPath, [tscCli, '--noEmit'], { cwd: app, stdio: 'inherit' });
if (typecheck.status !== 0) {
  console.error('❌ Pre-flight failed: mobile TypeScript typecheck errors detected. Aborting build.');
  process.exit(typecheck.status ?? 1);
}

const unitTests = spawnSync(process.execPath, [tsxCli, '--test', 'src/**/*.test.ts'], { cwd: app, stdio: 'inherit' });
if (unitTests.status !== 0) {
  console.error('❌ Pre-flight failed: mobile unit tests failed. Aborting build.');
  process.exit(unitTests.status ?? 1);
}
console.log('✔ Pre-flight verification passed (all edge-case tests & types clean).\n');
const signing = resolve(process.env.BETTERROADS_SIGNING_DIR ?? join(app, 'signing'));
for (const file of [join(signing, 'betterroads-upload.jks'), join(signing, 'keystore-password.txt')]) {
  if (!existsSync(file)) throw new Error(`Missing signing file: ${file}`);
}
const docker = spawnSync('docker', ['version'], { stdio: 'ignore' });
if (docker.status !== 0) throw new Error('Docker is required and must be running.');
mkdirSync(join(app, 'release'), { recursive: true });
const image = process.env.BETTERROADS_ANDROID_IMAGE ?? 'reactnativecommunity/react-native-android:latest';
const channel = process.env.BETTERROADS_RELEASE_CHANNEL === 'test' ? 'test' : 'stable';
const rawWeb = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
const rawAndroid = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim();
const webClientId = rawWeb || '442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com';
const androidClientId = rawAndroid || '442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com';

const envArgs = [
  '-e', `EXPO_PUBLIC_RELEASE_CHANNEL=${channel}`,
  '-e', `BETTERROADS_RELEASE_CHANNEL=${channel}`,
  '-e', `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=${webClientId}`,
  '-e', `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=${androidClientId}`,
];

if (process.env.GRADLE_WORKERS) {
  envArgs.push('-e', `GRADLE_WORKERS=${process.env.GRADLE_WORKERS}`);
}

for (const [k, v] of Object.entries(process.env)) {
  if (k.startsWith('EXPO_PUBLIC_') && !['EXPO_PUBLIC_RELEASE_CHANNEL', 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID', 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID'].includes(k)) {
    envArgs.push('-e', `${k}=${v}`);
  }
}

const args = ['run', '--rm', ...envArgs, '-v', `${app}:/proj`, '-v', `${signing}:/signing:ro`, '-v', 'betterroads-gradle-home:/opt/gradle-home', '-w', '/proj', image, 'bash', '/proj/build-release.sh'];
console.log(`Building BetterRoads Android ${channel} release with ${image}`);
const result = spawnSync('docker', args, { stdio: 'inherit' });
if (result.status !== 0) process.exit(result.status ?? 1);
console.log(`Signed APK and AAB written to ${join(app, 'release')}`);
