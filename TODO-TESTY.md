# Sprawdzenie v0.5.1 na Apple TV (ekran główny telewizora)

Najpierw otwórz aplikację i wybierz profil, a potem postaw kindajellyfin w górnym rzędzie aplikacji.

- [ ] Po ustawieniu fokusu na ikonie widać duże kadry: najpierw „Oglądaj dalej”, potem „Ostatnio dodane”
- [ ] Wybranie filmu otwiera go w aplikacji od razu na właściwym profilu, a odtwarzanie rusza od zapisanego miejsca
- [ ] Po obejrzeniu kawałka i wyjściu z aplikacji podpowiedzi się odświeżają
- [ ] Ustawienia → Ekran główny Apple TV: „Rzędy kart” i „Tylko logo” zmieniają wygląd
- [ ] Strona filmu: z obsady po prawej stronie „góra” od razu wraca do przycisków

---

# Sprawdzenie v0.4.0 na Apple TV (nowy wygląd)

Gdy coś nie działa, dopisz pod punktem, na którym ekranie i co się stało.

- [x] Aplikacja się uruchamia, Ustawienia pokazują wersję 0.4.0, a profil jest nadal zalogowany
- [ ] Napisy w aplikacji mają nowy krój, a polskie litery (ąćęłńóśźż) wyglądają normalnie
- [ ] Z pierwszego rzędu strony głównej w górę dochodzisz do górnego paska, a w dół wracasz do kart
- [ ] Zakładki bibliotek, lupa, ustawienia i awatar w górnym pasku otwierają właściwe ekrany
- [x] Szybkie przechodzenie po kartach jest płynne: tło, kolor i poświata przenikają się bez zacięć
- [ ] W bibliotece: fokus nie gubi się między filtrami a plakatami, a panel filtra zakrywa górny pasek
- [ ] Po powrocie ze szczegółów i z filmu fokus wraca na tę samą kartę
- [ ] Przy starcie filmu widać tytuł i „wczytuję…”, a panel znika dopiero po starcie obrazu
- [ ] Odtwarzacz: przyciski ±10 s, pasek z miniaturami, menu Napisy, Dźwięk i Więcej
- [ ] „Pomiń czołówkę” i karta następnego odcinka: fokus jest od razu na przycisku, w ostatniej minucie widać odliczanie
- [ ] Teksty są czytelne z kanapy i nic nie jest ucięte przy krawędziach ekranu

---

# Sprawdzenie v0.3.0 na Apple TV

Gdy coś nie działa, dopisz pod punktem tytuł pliku i co się stało.

## 1. Najważniejsze
- [x] Aplikacja się uruchamia, Ustawienia pokazują wersję 0.3.0, a na ekranie głównym telewizora jest ikona z meduzą
- [x] Profil jest nadal zalogowany po aktualizacji
- [x] Strona główna nie zacina się przy szybkim przechodzeniu po kartach z dużymi zdjęciami
- [x] Film startuje, a „Wznów” trafia w dobre miejsce
- [x] Wstecz podczas filmu najpierw chowa panel, a dopiero potem wychodzi

## 2. Obraz i dźwięk
Pliki znajdziesz tak: biblioteka → Jakość. Nazwa formatu jest w szczegółach filmu i pod tytułem w odtwarzaczu.
- [ ] Dolby Vision, profil 8: telewizor przełącza się na Dolby Vision, kolory są normalne
- [ ] Dolby Vision, profil 7 (remuxy): to samo, bez zielonego lub fioletowego obrazu
- [ ] HDR10 lub HDR10+: telewizor przełącza się na HDR
- [ ] Dolby Atmos z pliku WEB-DL: soundbar pokazuje Atmos
- [ ] Dolby TrueHD: jest dźwięk wielokanałowy (kanały sufitowe na razie nie zadziałają)
- [ ] TrueHD z włączonym „Dźwięk bezstratny”: nadal wielokanałowy, nie stereo

## 3. Napisy
- [ ] PGS: widoczne i we właściwym miejscu
- [ ] ASS: kolory i położenie (złożone efekty anime jeszcze nie działają)
- [x] Napisy z oznaczeniem „osobny plik” wyświetlają się, polskie znaki są poprawne
- [x] Rozmiar, kolor, tło i położenie z Ustawień działają w filmie
- [x] Więcej → Opóźnienie napisów przesuwa je w dobrą stronę (plus = później)

## 4. Sterowanie filmem
- [x] Lewo i prawo przy ukrytym panelu przewija; kilka naciśnięć daje jeden skok
- [x] Przytrzymanie lewo lub prawo przewija szybko i zatrzymuje się po puszczeniu
- [x] Nad paskiem widać miniatury (tylko gdy serwer je wygenerował)
- [x] Rozdziały przenoszą we właściwe miejsce
- [x] Tempo 1,25× działa, dźwięk nie zmienia wysokości, następny film rusza z normalnym tempem
- [x] Zmiana dźwięku i wersji w trakcie filmu zachowuje miejsce

## 5. Seriale
- [x] Szczegóły serialu proponują właściwy następny odcinek, przyciski sezonów zmieniają listę
- [x] „Pomiń czołówkę” działa; po ustawieniu „Pomijaj od razu” znika sama
- [x] Następny odcinek włącza się sam, z tym samym językiem dźwięku i napisów
- [x] Ostatni odcinek sezonu przechodzi do następnego sezonu
- [x] Po 3 odcinkach bez dotykania pilota pojawia się „Nadal oglądasz?”

## 6. Biblioteki i szukanie
- [x] Filtry i kolejność działają; zapisz, ile trwa szukanie Dolby Vision w całej bibliotece
- [x] Powrót ze szczegółów trafia na tę samą kartę
- [x] Przewijanie długiej listy jest płynne
- [x] Szukanie: klawiatura, dyktowanie, wyniki
- [x] Osoba z obsady pokazuje swoje filmy, kolekcje się otwierają
- [x] Ulubione i obejrzane zapisują się i są widoczne w zwykłym Jellyfinie

## 7. Ustawienia
- [x] Zmiana języka dźwięku i napisów działa w następnym filmie i jest widoczna w Jellyfinie w przeglądarce
- [x] Ustawienia zostają po ponownym uruchomieniu i są osobne dla każdego profilu
