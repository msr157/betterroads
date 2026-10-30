#!/usr/bin/env node
/**
 * build-apk-rackops.mjs
 *
 * Compiles BetterRoads Android release directly on the RackOps fleet
 * (rogue-server-precision-tower-7810: 36 Xeon cores, 64GB RAM, 932GB /data partition).
 *
 * Usage:
 *   node scripts/build-apk-rackops.mjs [--channel=stable|test] [--upload-github]
 */

import { execSync, spawnSync } from 'node:child_process';
import { readFileSync, existsSync, unlinkSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const appJsonPath = join(root, 'mobile', 'app', 'app.json');
const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'));
const version = appJson.expo.version;

// Parse args
const args = process.argv.slice(2);
const channelArg = args.find((a) => a.startsWith('--channel='))?.split('=')[1] ?? 'stable';
const uploadGh = args.includes('--upload-github');

console.log(`\n══════════════════════════════════════════════════════════════`);
console.log(`   BetterRoads RackOps Android Builder — v${version}`);
console.log(`   Fleet Node: rogue-server-precision-tower-7810 (36 cores)`);
console.log(`   Target Channel: ${channelArg}`);
console.log(`══════════════════════════════════════════════════════════════\n`);

const ROGUE_SERVER = 'rogue-server@100.82.188.57';
const REMOTE_BUILD_DIR = '/home/rogue-server/betterroads-mobile-build';
const REPO_DIR = `${REMOTE_BUILD_DIR}/repo`;
const SIGNING_DIR = `${REMOTE_BUILD_DIR}/signing`;
const CACHE_DIR = `${REMOTE_BUILD_DIR}/gradle-cache`;
const RELEASE_DIR = `${REMOTE_BUILD_DIR}/release`;
const localReleaseDir = join(root, 'mobile', 'app', 'release');

function runRemote(cmd, label) {
  if (label) console.log(`▶ ${label}...`);
  const result = spawnSync('ssh', ['-n', '-o', 'BatchMode=yes', ROGUE_SERVER, cmd], {
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error(`Remote command failed with status ${result.status}`);
  }
}

// 0. Pre-flight local validation
console.log('▶ Pre-flight verification: running mobile typecheck and test suite...');
const appDir = join(root, 'mobile', 'app');
const tscCli = join(appDir, 'node_modules', 'typescript', 'bin', 'tsc');
const tsxCli = [
  join(root, 'backend', 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  join(appDir, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
  join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs'),
].find(existsSync);

const typecheck = spawnSync(process.execPath, [tscCli, '--noEmit'], { cwd: appDir, stdio: 'inherit' });
if (typecheck.status !== 0) {
  console.error('❌ Pre-flight failed: mobile TypeScript typecheck errors detected. Aborting RackOps build.');
  process.exit(typecheck.status ?? 1);
}
const unitTests = spawnSync(process.execPath, [tsxCli, '--test', 'src/**/*.test.ts'], { cwd: appDir, stdio: 'inherit' });
if (unitTests.status !== 0) {
  console.error('❌ Pre-flight failed: mobile unit tests failed. Aborting RackOps build.');
  process.exit(unitTests.status ?? 1);
}
console.log('✔ Pre-flight verification passed (all edge-case tests & types clean).\n');

// 1. Sync mobile source to rogue-server
console.log('▶ Syncing mobile source tree to rogue-server...');
runRemote(`mkdir -p ${REPO_DIR} ${SIGNING_DIR} ${CACHE_DIR} ${RELEASE_DIR}`);

const localArchive = join(root, 'mobile-build-sync.tar.gz');
const remoteArchive = `${REMOTE_BUILD_DIR}/mobile-build-sync.tar.gz`;

try {
  execSync(
    `tar -czf "${localArchive}" --exclude=node_modules --exclude=.cxx --exclude=build --exclude=release mobile scripts package.json pnpm-workspace.yaml pnpm-lock.yaml`,
    { cwd: root, stdio: 'inherit' }
  );
  execSync(`scp -o BatchMode=yes "${localArchive}" ${ROGUE_SERVER}:${remoteArchive}`, { stdio: 'inherit' });
  // Wipe previous extract so root-owned Gradle/android leftovers cannot break tar.
  runRemote(`docker run --rm -v ${REPO_DIR}:/w alpine rm -rf /w/mobile /w/scripts /w/package.json /w/pnpm-workspace.yaml /w/pnpm-lock.yaml && tar -xzf ${remoteArchive} -C ${REPO_DIR} && rm -f ${remoteArchive}`);
} catch (err) {
  console.error('Failed to sync repo archive to rogue-server:', err.message);
  process.exit(1);
} finally {
  try {
    if (existsSync(localArchive)) {
      unlinkSync(localArchive);
    }
  } catch {}
}

// 2. Ensure signing keys exist
runRemote(
  `test -f ${SIGNING_DIR}/betterroads-upload.jks && test -f ${SIGNING_DIR}/keystore-password.txt || (echo "Missing signing keys on rogue-server" && exit 1)`,
  'Verifying Android signing keystore on rogue-server'
);

// 3. Run Android build inside react-native-android container on rogue-server
console.log('▶ Launching compilation inside reactnativecommunity/react-native-android:latest on rogue-server...');
const dockerCmd = [
  'docker run --rm',
  '-e CI=1',
  `-e BETTERROADS_RELEASE_CHANNEL=${channelArg}`,
  `-e EXPO_PUBLIC_RELEASE_CHANNEL=${channelArg}`,
  '-e GRADLE_WORKERS=8',
  '-e EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com"',
  '-e EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID="442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com"',
  `-v ${REPO_DIR}/mobile/app:/proj`,
  `-v ${SIGNING_DIR}:/signing:ro`,
  `-v ${CACHE_DIR}:/root/.gradle`,
  '-w /proj',
  'reactnativecommunity/react-native-android:latest',
  'bash /proj/build-release.sh',
].join(' ');

const startTime = Date.now();
runRemote(dockerCmd, 'Building signed APK and AAB with 8 parallel Gradle workers');
const duration = Math.round((Date.now() - startTime) / 1000);
console.log(`✓ Compilation completed in ${duration} seconds.`);

// Copy outputs to remote release dir
runRemote(`cp -u ${REPO_DIR}/mobile/app/release/* ${RELEASE_DIR}/ && ls -lh ${RELEASE_DIR}`, 'Verifying built artifacts');

// Sync artifacts back to local release dir
console.log(`▶ Syncing build artifacts back to local release dir (${localReleaseDir})...`);
try {
  execSync(`scp -o BatchMode=yes ${ROGUE_SERVER}:${RELEASE_DIR}/* "${localReleaseDir}/"`, { stdio: 'inherit' });
  console.log(`✓ Artifacts synced locally.`);
} catch (err) {
  console.warn(`Local sync warning: ${err.message}`);
}

// 4. Publish artifact release to RackOps
const rackopsPublish = `/usr/local/bin/rackops release betterroads-frontend ${RELEASE_DIR}/BetterRoads.apk --server http://100.82.217.249:8090 --token rk_369b2b559f5a9e09339ebe6de7429b4f2a29c81bb7ac9589`;
runRemote(rackopsPublish, 'Publishing BetterRoads.apk to RackOps release LKG storage');

// 5. Upload to GitHub Release
if (uploadGh) {
  const ghTag = `v${version}`;
  console.log(`▶ Uploading artifacts to GitHub release ${ghTag}...`);
  try {
    execSync(`gh release upload ${ghTag} "${localReleaseDir}/BetterRoads.apk" "${localReleaseDir}/BetterRoads-v${version}"* --clobber`, {
      cwd: root,
      stdio: 'inherit',
    });
    console.log(`✓ GitHub release ${ghTag} updated with fresh RackOps build artifacts.`);
  } catch (err) {
    console.warn(`GitHub upload skipped or failed: ${err.message}`);
  }
}

console.log(`\n══════════════════════════════════════════════════════════════`);
console.log(`   ✓ RackOps Android build successful!`);
console.log(`   Fleet Node: rogue-server (36 Xeon cores)`);
console.log(`   Artifacts: ${RELEASE_DIR}/BetterRoads.apk`);
console.log(`   Download: https://betterroads.org/downloads/BetterRoads.apk`);
console.log(`══════════════════════════════════════════════════════════════\n`);
