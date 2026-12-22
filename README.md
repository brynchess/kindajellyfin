# kindajellyfin

Nowy interfejs dla Jellyfina: przeglądarka, Apple TV i Android TV. Plan: [docs/PLAN.md](docs/PLAN.md).

```
packages/core   klient Jellyfina i wspólna logika
apps/tv         aplikacja na Apple TV (React Native), odtwarzacz w modules/kinda-player
mockup          wzorzec wyglądu
```

```sh
npm ci && npm test && npm run typecheck
npm run test:live          # publiczne demo Jellyfina albo JELLYFIN_URL, JELLYFIN_USER, JELLYFIN_PASSWORD
scripts/build-tvos.sh      # na macOS: niepodpisana paczka IPA
```

`mockup/` to klikalna makieta na przykładowych danych, bez połączenia z serwerem. Każdy tytuł odtwarza ten sam zwiastun, a napisy w odtwarzaczu są przykładowe.

Sterowanie: strzałki, Enter, Esc lub Backspace.

```sh
docker compose up -d --build        # podgląd
cd mockup && npm ci && npm test     # testy rozpoznawania napisów i wersji
```

Kadry i zwiastun: otwarte filmy © Blender Foundation / Blender Studio, [studio.blender.org](https://studio.blender.org/films/). Licencje podają strony poszczególnych filmów; sprawdź je przed publicznym udostępnieniem makiety.
