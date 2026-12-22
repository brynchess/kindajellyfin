#!/usr/bin/env bash
# Buduje niepodpisaną paczkę IPA na Apple TV (uruchamiać na macOS z Xcode). Podpisuje ją potem atvloadly.
set -euo pipefail
cd "$(dirname "$0")/.."

command -v xcodebuild >/dev/null || { echo "Brak Xcode. Ten skrypt działa tylko na macOS." >&2; exit 1; }
command -v pod >/dev/null || { echo "Brak CocoaPods. Zainstaluj: brew install cocoapods" >&2; exit 1; }
xcodebuild -version
xcodebuild -showsdks | grep -q appletvos || { echo "Brak SDK tvOS. Pobierz: xcodebuild -downloadPlatform tvOS" >&2; exit 1; }

npm ci
cd apps/tv
mkdir -p build
exec > >(tee build/setup.log) 2>&1
export EXPO_TV=1 CI=1
npm exec -- expo prebuild --clean --platform ios --no-install
(cd ios && pod install)

out="$PWD/build"
mkdir -p "$out/ipa/Payload"
xcodebuild -workspace ios/kindajellyfin.xcworkspace -scheme kindajellyfin -configuration Release \
  -destination 'generic/platform=tvOS' -derivedDataPath "$out/derived" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build | tee "$out/build.log" | grep -E "error:|BUILD" || true
app="$out/derived/Build/Products/Release-appletvos/kindajellyfin.app"
[ -d "$app" ] || { echo "Build nie powiódł się. Pełny log: $out/build.log" >&2; exit 1; }
ditto "$app" "$out/ipa/Payload/kindajellyfin.app"
(cd "$out/ipa" && zip -qry ../kindajellyfin-tvos.ipa Payload)
echo "Gotowe: $out/kindajellyfin-tvos.ipa"
