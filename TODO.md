# TODO

## Faza 1: próba na sprzęcie
- [x] Zatwierdzić architekturę i kierunek wyglądu (docs/PLAN.md)
- [x] packages/core: logowanie, biblioteki, odtwarzanie, segmenty, ścieżki, testy na żywym serwerze
- [x] apps/tv: profile, logowanie kodem, strona główna, szczegóły, odtwarzacz (niesprawdzone na urządzeniu)
- [x] Repozytorium na GitHubie i budowanie na Actions (.github/workflows/tvos.yml)
- [x] Pierwszy udany build tvOS i wydanie
- [x] Uruchomienie na telewizorze: v0.1.2 uruchamia się na Apple TV (tvOS 27.2.1); naprawiono adres bez `https://` (`Jellyfin.connect` rozwiązuje HTTPS i przekierowania 301 przed POST-ami)
- [ ] Ikona i Top Shelf dla tvOS (teraz pusta plansza)
- [x] Atvloadly uruchomione na TrueNAS (deploy/atvloadly)
- [ ] Atvloadly: parowanie telewizora, Apple ID, instalacja, sprawdzone automatyczne odnowienie
- [ ] Próba na prawdziwych plikach: Dolby Vision 7 i 8, HDR10, Atmos E-AC-3 i TrueHD, ASS, PGS

## Faza 2: pierwsza wersja Apple TV
- [ ] Zewnętrzne pliki napisów w odtwarzaczu (na razie działają tylko napisy z pliku filmu)
- [ ] Pełne style ASS (libass)
- [ ] Miniatury przewijania, rozdziały, „nadal oglądasz?”
- [x] Szukanie, przeglądanie całych bibliotek, filtry (też Dolby Vision, HDR, Atmos, ASS, PGS), ulubione, obejrzane
- [ ] Sprawdzić na telewizorze v0.2.0: fokus w bibliotece i szukaniu, płynność przy dużych zdjęciach, tempo szukania Dolby Vision
- [ ] Ustawienia: segmenty, wygląd napisów, języki
- [ ] Ikona i grafiki aplikacji
- [ ] apps/web według makiety

## Napisy
- [ ] Wtyczka serwera: wykrywanie języka po treści (algorytm i testy w mockup/src/smart)
