# kindajellyfin

Nowy interfejs dla Jellyfina: przeglądarka, Apple TV i Android TV. Plan: [docs/PLAN.md](docs/PLAN.md).

```
packages/core   klient Jellyfina i wspólna logika
apps/web        strona w przeglądarce (React), obraz Dockera z nginx
apps/tv         aplikacja na Apple TV (React Native), odtwarzacz w modules/kinda-player
mockup          wzorzec wyglądu
```

```sh
npm ci && npm test && npm run typecheck
npm run test:live          # publiczne demo Jellyfina albo JELLYFIN_URL, JELLYFIN_USER, JELLYFIN_PASSWORD
scripts/build-tvos.sh      # na macOS: niepodpisana paczka IPA
```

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
