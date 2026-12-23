# kindajellyfin

Nowy interfejs dla Jellyfina: przeglądarka, Apple TV i Android TV. Plan: [docs/PLAN.md](docs/PLAN.md).

```
packages/core   klient Jellyfina i wspólna logika
apps/web        strona w przeglądarce (React), obraz Dockera z nginx
apps/tv         aplikacja na Apple TV i Android TV (React Native), odtwarzacz w modules/kinda-player
mockup          wzorzec wyglądu
```

```sh
npm ci && npm test && npm run typecheck
npm run test:live          # publiczne demo Jellyfina albo JELLYFIN_URL, JELLYFIN_USER, JELLYFIN_PASSWORD
scripts/build-android-tv.sh # podpisany APK dla ARM 32/64
scripts/build-tvos.sh      # na macOS: niepodpisana paczka IPA
```

## Android TV

Zainstaluj podpisany APK na telewizorze z Android TV 7 lub nowszym. W aplikacji podaj adres serwera Jellyfin z portem. Użyj Quick Connect albo loginu i hasła. HTTP jest dostępne dla zaufanej sieci domowej. Poza nią używaj HTTPS.

Pilotem wybierasz elementy i otwierasz panel odtwarzacza. Na pasku czasu lewo i prawo przewijają, a OK zatwierdza skok. Wstecz zamyka kolejno listę, panel i film. Wyjście do ekranu domowego wstrzymuje odtwarzanie.

Media3 otwiera oryginał. Po błędzie formatu lub dekodera aplikacja prosi Jellyfin o HLS H.264 z dźwiękiem AAC stereo. Tryb zgodności wymaga uprawnień do transkodowania. Obsługa HDR i dźwięku przestrzennego przy odtwarzaniu oryginału zależy od sprzętu. Regulacja opóźnień i dekodowanie TrueHD do PCM z wersji tvOS są niedostępne.

### Budowanie

Po `npm ci` uruchom `scripts/build-android-tv.sh` w środowisku z Node 24, JDK 21, OpenSSL i Android SDK (`ANDROID_HOME`, domyślnie `~/android-sdk`). Potrzebne są platforma 36, Build Tools 36.0.0, NDK 27.1.12297006 i CMake 3.22.1. Wynik znajdziesz w `apps/tv/build/kindajellyfin-android-tv.apk`.

Skrypt tworzy przy pierwszym wydaniu prywatny katalog `~/.android/kindajellyfin` lub wskazany przez `KINDA_SIGNING_DIR`. Zachowaj jego bezpieczną kopię poza repozytorium. Aktualizacje APK wymagają tego samego klucza. Przed kolejnym wydaniem zwiększ `android.versionCode` w `apps/tv/app.json`.

## Strona

```sh
docker compose up -d --build        # podgląd na porcie 8080
```

Na serwerze domowym działa gotowy obraz, [deploy/web/compose.yaml](deploy/web/compose.yaml). Zmienna `JELLYFIN_URL` to adres Jellyfina widziany z kontenera: strona przekazuje wtedy do niego cały ruch, więc wystarcza jedna subdomena, a przeglądarka nie pyta o adres. Bez tej zmiennej adres serwera wpisuje się przy logowaniu.

Klawisze w odtwarzaczu: spacja lub K pauza, strzałki albo J i L przewijanie, F pełny ekran, M wyciszenie, Esc powrót.

Nowy obraz: `scripts/publish-github.sh web-v0.1.0`.

## Makieta

`mockup/` to klikalna makieta na przykładowych danych, bez połączenia z serwerem. Każdy tytuł odtwarza ten sam zwiastun, a napisy w odtwarzaczu są przykładowe.

```sh
cd mockup && npm ci && npm test     # testy rozpoznawania napisów i wersji
```

Kadry i zwiastun: otwarte filmy © Blender Foundation / Blender Studio, [studio.blender.org](https://studio.blender.org/films/). Licencje podają strony poszczególnych filmów; sprawdź je przed publicznym udostępnieniem makiety.
