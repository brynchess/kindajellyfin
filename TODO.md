# TODO

## Faza 1: próba na sprzęcie
- [x] Zatwierdzić architekturę i kierunek wyglądu (docs/PLAN.md)
- [x] packages/core: logowanie, biblioteki, odtwarzanie, segmenty, ścieżki, testy na żywym serwerze
- [x] apps/tv: profile, logowanie kodem, strona główna, szczegóły, odtwarzacz
- [x] Repozytorium na GitHubie i budowanie na Actions (.github/workflows/tvos.yml)
- [x] Pierwszy udany build tvOS i wydanie
- [x] Uruchomienie na telewizorze: v0.1.2 uruchamia się na Apple TV (tvOS 27.2.1); naprawiono adres bez `https://` (`Jellyfin.connect` rozwiązuje HTTPS i przekierowania 301 przed POST-ami)
- [x] Ikona i Top Shelf dla tvOS (scripts/make-icons.py)
- [x] Atvloadly uruchomione na TrueNAS (deploy/atvloadly)
- [x] Atvloadly: parowanie telewizora, Apple ID, instalacja, sprawdzone automatyczne odnowienie
- [x] Próba na prawdziwych plikach: Dolby Vision 7 i 8, HDR10, Atmos E-AC-3, TrueHD
- [ ] Próba na prawdziwych plikach: napisy ASS i PGS

## Faza 2: pierwsza wersja Apple TV
- [x] Zewnętrzne pliki napisów, opóźnienie i wygląd napisów
- [ ] Graficzne napisy z osobnych plików (PGS, VobSub poza filmem)
- [ ] Pełne style ASS (libass)
- [x] Miniatury przewijania, rozdziały, tempo, „nadal oglądasz?”, przejście do następnego sezonu
- [x] Sezony, obsada, kolekcje
- [ ] Kanały sufitowe Atmos w TrueHD (opcja TrueHDObjectAudio w AetherEngine)
- [x] Szukanie, przeglądanie całych bibliotek, filtry (też Dolby Vision, HDR, Atmos, ASS, PGS), ulubione, obejrzane
- [x] Sprawdzić na telewizorze v0.3.0 według TODO-TESTY.md
- [x] Ustawienia: segmenty, wygląd napisów, języki
- [x] Docelowy wygląd z makiety na Apple TV (v0.4.0)
- [x] Podpowiedzi na ekranie głównym Apple TV: „Oglądaj dalej” i „Ostatnio dodane” (v0.5.1)
- [ ] Sprawdzić na telewizorze v0.4.0 i v0.5.1 według TODO-TESTY.md

## Web
- [x] apps/web według makiety, na wspólnym packages/core
- [x] Odtwarzacz w przeglądarce: pliki wprost, a resztę przepakowuje lub transkoduje Jellyfin
- [x] Kontener obok Jellyfina (deploy/web) i obraz budowany na GitHubie
- [ ] Instalacja na TrueNAS i subdomena (operator)
- [ ] Próba na prawdziwych plikach w Safari i na iPhonie, także HEVC i Dolby Vision
- [ ] Napisy ASS z pełnym stylem; teraz sam tekst, z położeniem u góry i kursywą

## Napisy
- [ ] Wtyczka serwera: wykrywanie języka po treści (algorytm i testy w mockup/src/smart)
