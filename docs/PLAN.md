# kindajellyfin: rozeznanie i plan

Nowy interfejs dla serwera Jellyfin: przeglądarka, Apple TV (priorytet) i Android TV. Serwer zostaje oryginalny, żeby działały aktualizacje, wtyczki i inne klienty.

Status: zatwierdzony 2026-12-22. Trwa faza 1.

## 1. Co wynika z rozeznania

### Apple TV nie ma przeglądarki
tvOS nie udostępnia WebKita, więc strony WWW nie da się tam opakować w aplikację. Interfejs na Apple TV musi rysować kontrolki natywnie. To najważniejsze ograniczenie: Svelte wykluczałoby współdzielenie kodu z Apple TV, a React je umożliwia przez `react-native-tvos`, które obsługuje też Android TV.

### Pomieszane napisy: jest konkretna przyczyna
Jellyfin 10.11.11 zapisuje wyodrębnione napisy w pliku `<id filmu>/<numer ścieżki>.srt` i przy kolejnym odtwarzaniu sprawdza tylko, czy plik istnieje (`SubtitleEncoder.cs`). Numery ścieżek są jednak nadawane od nowa przy każdym skanowaniu (`FFProbeVideoInfo.cs`). Po podmianie pliku na inne wydanie etykieta pochodzi z nowego pliku, a treść ze starego. Stąd „polskie”, które są angielskie.

Od wersji 12.0 serwer zapisuje obok pliku metrykę źródła i odrzuca nieaktualne kopie. **Samo przejście na 12.x usuwa ten błąd.** Wniosek pochodzi z lektury kodu; nie odtworzyliśmy go jeszcze na bibliotece operatora.

Zostają przypadki, których serwer nie naprawi:
- autor pliku wpisał zły język,
- pole języka jest puste („Undefined”),
- metadane w pliku mają pierwszeństwo przed nazwą `film.pl.srt`,
- w nazwie pliku napisów język jest zgadywany z każdego członu, który przypomina kod języka.

### Wersje filmu
Serwer podaje wersje w `MediaSources`, ale nazywa je fragmentem nazwy pliku. Dane do ładnej etykiety (nazwa, rozdzielczość, HDR, przepływność) są w API, więc wystarczy klient.

### Certyfikat na Apple TV
| Droga | Ważność | Odnawianie | Koszt |
|---|---|---|---|
| Darmowe Apple ID + [atvloadly](https://github.com/bitxeno/atvloadly) | 7 dni, do 3 aplikacji | automatyczne, z kontenera Docker lub dodatku Home Assistant w sieci domowej | 0 |
| Apple Developer Program | profil ok. 1 rok, TestFlight ok. 90 dni* | nowy build raz na jakiś czas | 99 USD rocznie |

\* Do potwierdzenia w dokumentacji Apple przed wyborem.

Aplikacja przestaje się uruchamiać dopiero po wygaśnięciu podpisu, więc odnawianie musi mieć zapas i powiadomienie o błędzie (Home Assistant).

Wybrane: darmowe Apple ID i atvloadly.

### Budowanie
Wybrane: GitHub Actions, obraz `xcode-27` (`.github/workflows/tvos.yml`). Xcode 27 działa tylko na Apple Silicon, więc macOS w Dockerze na zwykłym PC kończy na 26.6. Najpierw tani Linux sprawdza testy i typy, dopiero potem rusza Mac. Paczka jest niepodpisana, podpisuje ją atvloadly na TrueNAS (`deploy/atvloadly/compose.yaml`).

W publicznym repozytorium standardowe maszyny są darmowe, w prywatnym zużywają limit konta, a Mac robi to wielokrotnie szybciej niż Linux.

## 2. Architektura

Monorepo, jeden język (TypeScript), dwa sposoby rysowania:

```
packages/core     API Jellyfina, sesja, kolejka, segmenty, wybór ścieżek, rozpoznawanie napisów i wersji
packages/design   kolory, typografia, czasy animacji, skala TV
apps/web          React + Radix (gotowe, dostępne kontrolki) + Motion
apps/tv           react-native-tvos (Expo): Apple TV i Android TV
native/player     moduł odtwarzacza: Swift na tvOS, Media3/ExoPlayer na Androidzie
server/plugin     wtyczka C#: rozpoznawanie języka napisów po treści
```

Dlaczego nie jeden kod wszędzie: gotowe biblioteki kontrolek działają w przeglądarce, a na TV liczy się natywny silnik fokusu, który daje płynność i zachowanie znane z tvOS. Wspólna jest cała logika i wygląd, osobne tylko widoki.

### Odtwarzacz na Apple TV: największe ryzyko projektu
Wybrany do próby: [AetherEngine](https://github.com/superuser404notfound/AetherEngine). FFmpeg otwiera plik, a obraz i Atmos oddaje systemowemu AVPlayerowi. Według dokumentacji obsługuje MKV, Dolby Vision 5/7/8, HDR10+, Atmos w E-AC-3, ASS i PGS, czyli całą listę wymagań pierwszej wersji.

- Oficjalnie wymaga Xcode 27. Autorzy co tydzień sprawdzają też build na 26.3, ale bez gwarancji. Budujemy na 27.
- Atmos w TrueHD (typowy remux 4K) domyślnie traci kanały sufitowe. Silnik ma na to osobną, wyłączoną opcję; ocenimy ją na soundbarze.
- ASS: kolory, pogrubienie i położenie działają prosto, pełne efekty anime wymagają dołożenia libass.
- Licencja LGPL-3.0 z wyjątkiem dla App Store.
- Zapas: AVPlayer z przepakowaniem do HLS po stronie serwera.

## 3. Rozpoznawanie

**Napisy.** Wtyczka czyta próbkę tekstu każdej ścieżki, wykrywa język i zapisuje wynik u siebie, bez zmieniania plików. Działa w tle po skanowaniu. Przy małej ilości tekstu albo niepewnym wyniku zostawia język z pliku. Napisy graficzne (PGS, VobSub) wymagają OCR, to późniejszy etap. Bez wtyczki klient pokazuje język z pliku.

**Wersje.** Najpierw nazwa pliku (Remux, Blu-ray, WEB-DL, WEBRip, telewizja, DVD; Dolby Vision, HDR, Atmos, wersja reżyserska), potem przepływność i rozdzielczość, wtedy z dopiskiem „prawdopodobnie”.

**Wyświetlanie.** Etykieta po ludzku, dokładna nazwa małą czcionką w nawiasie: **Angielskie** (Polish - ASS).

Oba algorytmy działają już w makiecie i mają testy: `mockup/src/smart`.

## 4. Zgodność z Jellyfinem

Funkcja jest gotowa dopiero, gdy działa w web i na Apple TV.

| Obszar | Zakres | Etap |
|---|---|---|
| Logowanie | hasło, Quick Connect, wiele serwerów i profili | 2 |
| Biblioteki | filmy, seriale, kolekcje, filtry, sortowanie, szukanie, ulubione, obejrzane | 2 |
| Odtwarzanie | direct play, przepakowanie, transkodowanie, wznawianie, raportowanie postępu | 1-2 |
| Segmenty | czołówka, napisy końcowe, streszczenie, zapowiedź, reklamy; dla każdego: pomiń, zapytaj, ignoruj | 2 |
| Wygoda | miniatury przewijania, rozdziały, następny odcinek, „nadal oglądasz?”, tempo | 2 |
| Napisy | wybór, wygląd, opóźnienie, ASS, PGS, pobieranie z dostawców | 2-3 |
| Wersje | wybór przed i w trakcie, z zachowaniem pozycji | 2 |
| Sterowanie | pilot z innego urządzenia, SyncPlay | 3 |
| Muzyka | albumy, kolejka, teksty, miks | 4 |
| Telewizja | kanały, program, nagrania | 4 |
| Pozostałe | zdjęcia, książki, playlisty, pobieranie | 4 |
| Administracja | na początku oryginalny panel pod dotychczasowym adresem | 5 |

## 5. Interfejs

Pokazany w makiecie:
- **Światło z filmu.** Barwa ekranu, akcent i poświata pochodzą z bieżącego tytułu i płynnie się zmieniają.
- **Fokus jest bohaterem.** Karta rośnie i świeci, tło pokazuje jej film, a powrót trafia na tę samą kartę.
- **Trzy metry od ekranu.** Cały układ ma jedną skalę, od telefonu do TV.
- **Animacja coś znaczy.** Pokazuje, skąd przyszło okno i dokąd wraca. Szanuje systemowe ograniczenie ruchu.
- **Pilot.** Strzałki, OK i Wstecz wystarczają do wszystkiego; mysz i dotyk działają równolegle.

## 6. Kolejność prac

1. **Próba na sprzęcie.** Build tvOS z macOS w Dockerze, podpis, instalacja, odnowienie. Odtworzenie prawdziwych plików: 4K Dolby Vision, ASS, PGS, Atmos. Wynik wybiera silnik.
2. **Rdzeń i pierwsza wersja.** `core` z testami na żywym serwerze, web i Apple TV: od logowania po pomijanie czołówki, napisy i wersje.
3. **Wtyczka napisów i Android TV.** Ten sam kod `apps/tv`, odtwarzacz Media3, próba na MiBoxie. SyncPlay i zdalne sterowanie.
4. **Pełna zgodność.** Muzyka, telewizja, reszta tabeli.
5. **Administracja** w nowym wyglądzie.

Apple TV idzie pierwsze, bo tam jest całe ryzyko. Gdyby próba z fazy 1 się nie udała, zmieni się architektura, a nie gotowa aplikacja.
