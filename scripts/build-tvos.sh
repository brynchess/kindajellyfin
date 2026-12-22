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
# CocoaPods z Homebrew chowa swoje biblioteki przed zwykłym ruby.
if ! ruby -e 'require "xcodeproj"' 2>/dev/null; then
  export GEM_HOME="$PWD/build/gems" GEM_PATH="$PWD/build/gems"
  gem install --no-document xcodeproj
fi
ruby ../../scripts/add-topshelf.rb .
unset GEM_HOME GEM_PATH
(cd ios && pod install)

out="$PWD/build"
mkdir -p "$out/ipa/Payload"
# Kod wyjścia xcodebuild decyduje o wyniku: po błędzie w Podach katalog .app i tak może istnieć.
if ! xcodebuild -workspace ios/kindajellyfin.xcworkspace -scheme kindajellyfin -configuration Release \
  -destination 'generic/platform=tvOS' -derivedDataPath "$out/derived" \
  CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build > "$out/build.log" 2>&1; then
  grep -E "error:|BUILD FAILED" "$out/build.log" | sort -u | head -50 || true
  echo "Build nie powiódł się. Pełny log: $out/build.log" >&2
  exit 1
fi
app="$out/derived/Build/Products/Release-appletvos/kindajellyfin.app"
for part in kindajellyfin main.jsbundle Info.plist PlugIns/TopShelf.appex/TopShelf; do
  [ -s "$app/$part" ] || { echo "Paczka jest niekompletna: brak $part" >&2; exit 1; }
done
# Biblioteki odtwarzacza przychodzą przez SPM w podspecu, a CocoaPods ich nie dołącza do aplikacji.
for fw in "$(dirname "$app")"/AetherLib*.framework; do
  [ -d "$fw" ] || { echo "Brak bibliotek odtwarzacza w wynikach buildu" >&2; exit 1; }
  ditto "$fw" "$app/Frameworks/$(basename "$fw")"
  rm -rf "$app/Frameworks/$(basename "$fw")"/{Headers,PrivateHeaders,Modules}
done
# Brak choćby jednej biblioteki zamyka aplikację zaraz po starcie.
for bin in "$app/kindajellyfin" "$app"/Frameworks/*.framework; do
  [ -d "$bin" ] && bin="$bin/$(basename "$bin" .framework)"
  libs=$(otool -L "$bin")
  for lib in $(awk '$1 ~ /^@rpath/ {print $1}' <<<"$libs"); do
    [ -e "$app/Frameworks/${lib#@rpath/}" ] || { echo "Paczka jest niekompletna: $(basename "$bin") wymaga $lib" >&2; exit 1; }
  done
done
# Atvloadly czyta uprawnienia z podpisu pliku, więc bez tego podpisu na próbę nie założy wspólnej grupy aplikacji i rozszerzenia.
# Biblioteki odtwarzacza przychodzą jako pliki tylko do odczytu.
chmod -R u+w "$app"
for fw in "$app"/Frameworks/*; do codesign --force --sign - "$fw"; done
for target in "$app/PlugIns/TopShelf.appex" "$app"; do
  codesign --force --sign - --entitlements topshelf/shared.entitlements "$target"
  codesign -d --entitlements - --xml "$target" 2>/dev/null | grep group.app.kindajellyfin.tv >/dev/null || { echo "Brak wspólnej grupy w podpisie: $target" >&2; exit 1; }
done
ditto "$app" "$out/ipa/Payload/kindajellyfin.app"
(cd "$out/ipa" && zip -qry ../kindajellyfin-tvos.ipa Payload)
echo "Gotowe: $out/kindajellyfin-tvos.ipa"
