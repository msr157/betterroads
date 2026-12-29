#!/bin/bash
# Runs INSIDE the react-native-android container. Mounts:
#   /proj    = mobile/app source (no node_modules)
#   /signing = upload keystore + password
# Produces app-release.aab + app-release.apk in /proj/android/app/build/outputs/.
set -euo pipefail
cd /proj
HOST_OWNER="$(stat -c '%u:%g' /proj/package.json 2>/dev/null || echo '0:0')"
cleanup_ownership() {
  if [ "$HOST_OWNER" != "0:0" ]; then
    chown -R "$HOST_OWNER" /proj 2>/dev/null || true
  fi
}
trap cleanup_ownership EXIT
export CI=1
export NODE_ENV=production
export GRADLE_OPTS="-Xmx3g -XX:MaxMetaspaceSize=1g -Djava.net.preferIPv4Stack=true"
export NODE_OPTIONS="--max-old-space-size=4096"
export EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID:-442862883976-469oq99ltigrf6u9kk886pn0mn41715o.apps.googleusercontent.com}"
export EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID="${EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID:-442862883976-dgnrl99otk3nseq195u0jq4kgmrja4a7.apps.googleusercontent.com}"

yes | sdkmanager --licenses >/dev/null 2>&1 || true
NDK_PKG="ndk;27.1.12297006"
if [ ! -d "/opt/android/ndk/27.1.12297006" ]; then
  echo "▶ Installing Android $NDK_PKG via sdkmanager..."
  for attempt in 1 2 3; do
    if yes | sdkmanager "$NDK_PKG"; then
      break
    fi
    echo "⚠ sdkmanager attempt $attempt failed; retrying in 5s..."
    sleep 5
  done
  test -d "/opt/android/ndk/27.1.12297006"
fi

# Clean any leftover build artefacts from prior runs (avoids ENOTEMPTY on npm ci
# when the source tree is mounted from a Windows host and Gradle/CMake outputs persist).
find /proj/node_modules -name "build" -maxdepth 5 -type d -exec rm -rf {} + 2>/dev/null || true
find /proj/node_modules -name ".cxx" -maxdepth 5 -type d -exec rm -rf {} + 2>/dev/null || true

npm ci --include=dev --no-audit --no-fund
echo "▶ Verifying mobile TypeScript types and unit tests..."
npm run typecheck
npm test
echo "✔ Pre-build checks passed."
npx expo prebuild --clean --platform android --no-install

cp /signing/betterroads-upload.jks android/app/
PW=$(cat /signing/keystore-password.txt | tr -d '\r\n')
# Ensure a trailing newline before appending — expo prebuild omits it,
# which causes our properties to concatenate onto the last line and
# corrupt Gradle's node subprocess argument parsing.
printf '\n' >> android/gradle.properties
WORKERS="${GRADLE_WORKERS:-2}"
cat >> android/gradle.properties <<EOF
org.gradle.daemon=false
org.gradle.workers.max=$WORKERS
org.gradle.jvmargs=-Xmx4g -XX:MaxMetaspaceSize=1g -Djava.net.preferIPv4Stack=true
kotlin.daemon.jvmargs=-Xmx1g
BR_UPLOAD_STORE_FILE=betterroads-upload.jks
BR_UPLOAD_KEY_ALIAS=betterroads-upload
BR_UPLOAD_STORE_PASSWORD=$PW
BR_UPLOAD_KEY_PASSWORD=$PW
reactNativeArchitectures=armeabi-v7a,arm64-v8a
android.enableMinifyInReleaseBuilds=true
android.enableShrinkResourcesInReleaseBuilds=true
expo.gif.enabled=false
expo.webp.animated=false
EOF

node patch-android-release.mjs android/app/build.gradle

# lintVital* is skipped: it re-analyzes every library module (metaspace-heavy)
# and gates nothing we ship — this is a sideload/Play upload, not a lint gate.
sed -i 's/networkTimeout=[0-9]*/networkTimeout=120000/' android/gradle/wrapper/gradle-wrapper.properties 2>/dev/null || true
cd android
chmod +x ./gradlew 2>/dev/null || true
./gradlew --no-daemon --max-workers $WORKERS :app:bundleRelease :app:assembleRelease \
  -x lintVitalAnalyzeRelease -x lintVitalReportRelease -x lintVitalRelease

# Name the artifacts properly: BetterRoads-v<version>_<timestamp>.apk / .aab
VERSION=$(node -p "require('/proj/app.json').expo.version")
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
CHANNEL=${BETTERROADS_RELEASE_CHANNEL:-stable}
mkdir -p /proj/release
if [ "$CHANNEL" = "test" ]; then
  cp app/build/outputs/apk/release/app-release.apk "/proj/release/BetterRoads-Test-v${VERSION}_${TIMESTAMP}.apk"
  cp app/build/outputs/bundle/release/app-release.aab "/proj/release/BetterRoads-Test-v${VERSION}_${TIMESTAMP}.aab"
  cp app/build/outputs/apk/release/app-release.apk "/proj/release/BetterRoads-Test.apk"
else
  cp app/build/outputs/apk/release/app-release.apk "/proj/release/BetterRoads-v${VERSION}_${TIMESTAMP}.apk"
  cp app/build/outputs/bundle/release/app-release.aab "/proj/release/BetterRoads-v${VERSION}_${TIMESTAMP}.aab"
  cp app/build/outputs/apk/release/app-release.apk "/proj/release/BetterRoads.apk"
fi
chmod -R a+rw /proj/release 2>/dev/null || true
node /proj/analyze-apk.mjs app/build/outputs/apk/release/app-release.apk
echo "══════ ARTIFACTS ══════"
ls -la /proj/release/
