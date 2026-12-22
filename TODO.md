# TODO

## Faza 1: próba na sprzęcie
- [x] Zatwierdzić architekturę i kierunek wyglądu (docs/PLAN.md)
- [x] packages/core: logowanie, biblioteki, odtwarzanie, segmenty, ścieżki, testy na żywym serwerze
- [x] apps/tv: profile, logowanie kodem, strona główna, szczegóły, odtwarzacz (niesprawdzone na urządzeniu)
- [x] Repozytorium na GitHubie i budowanie na Actions (.github/workflows/tvos.yml)
- [ ] Pierwszy udany build tvOS (log na gałęzi ci-log), potem wydanie: `scripts/publish-github.sh v0.1.0`
- [x] Atvloadly uruchomione na TrueNAS (deploy/atvloadly)
- [ ] Atvloadly: parowanie telewizora, Apple ID, instalacja, sprawdzone automatyczne odnowienie
- [ ] Próba na prawdziwych plikach: Dolby Vision 7 i 8, HDR10, Atmos E-AC-3 i TrueHD, ASS, PGS

## Faza 2: pierwsza wersja Apple TV
- [ ] Zewnętrzne pliki napisów w odtwarzaczu (na razie działają tylko napisy z pliku filmu)
- [ ] Pełne style ASS (libass)
- [ ] Miniatury przewijania, rozdziały, „nadal oglądasz?”
- [ ] Szukanie, przeglądanie całych bibliotek, filtry, ulubione, obejrzane
- [ ] Ustawienia: segmenty, wygląd napisów, języki
- [ ] Ikona i grafiki aplikacji
- [ ] apps/web według makiety

## Napisy
- [ ] Wtyczka serwera: wykrywanie języka po treści (algorytm i testy w mockup/src/smart)
