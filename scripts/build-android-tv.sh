#!/usr/bin/env bash
# Buduje i podpisuje APK na Android TV dla ARM 32/64. Wymaga npm ci i Android SDK.
set -euo pipefail
cd "$(dirname "$0")/../apps/tv"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
tools="$ANDROID_HOME/build-tools/36.0.0"
keydir="${KINDA_SIGNING_DIR:-$HOME/.android/kindajellyfin}"
mkdir -p build
out="$PWD/build/kindajellyfin-android-tv.apk"

export EXPO_TV=1 CI=1 NODE_ENV=production
../../node_modules/.bin/expo prebuild --platform android --no-install
(cd android && ./gradlew --max-workers=2 --no-parallel \
  -PreactNativeArchitectures=armeabi-v7a,arm64-v8a \
  -Pkotlin.compiler.execution.strategy=in-process :app:assembleRelease)

# Expo domyślnie używa publicznego klucza debug. Zastępujemy go stałym kluczem wydania.
umask 077
if [[ ! -e "$keydir" ]]; then
  mkdir -p "$keydir"
  openssl rand -hex 32 > "$keydir/password"
  keytool -genkeypair -keystore "$keydir/release.p12" -storetype PKCS12 \
    -storepass:file "$keydir/password" -alias kindajellyfin -keyalg RSA -keysize 3072 \
    -validity 10000 -dname "CN=kindajellyfin Android TV"
fi
"$tools/apksigner" sign --ks "$keydir/release.p12" --ks-pass "file:$keydir/password" \
  --out "$out" android/app/build/outputs/apk/release/app-release.apk
"$tools/apksigner" verify --verbose "$out"
"$tools/aapt" dump badging "$out" | grep -E '^(package:|sdkVersion:|leanback-launchable-activity:|native-code:)'
echo "$out"
