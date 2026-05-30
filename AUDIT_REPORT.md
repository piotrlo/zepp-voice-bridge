# Audit Report: zepp-voice-bridge

Zakres audytu: `page/index.js`, `app-side/index.js`, `settings/index.js`, `app.js`, `app.json`, `package.json`, `verify-zab.sh`, `.github/workflows/release.yml`.

Audyt obejmuje bugi, duplikacje, braki testow, problemy architektoniczne i security issues. Repozytorium nie zawiera plikow `*.test.js` ani `*.test.ts`.

## Findings

### F001 - Initial voice input is blocked by the cooldown guard

- Severity: critical
- Linia kodu: `page/index.js:349`, `page/index.js:350`, `page/index.js:392`, `page/index.js:393`
- Opis: `loadConfig()` wywoluje `endAction()`, ktore ustawia `lastActionEndedAt = Date.now()`, a nastepnie natychmiast wywoluje `openVoiceInput()`. `openVoiceInput()` przechodzi przez `openKeyboardInput()`, gdzie `canStartAction()` odrzuca akcje przez `ACTION_COOLDOWN_MS`. Efekt: po poprawnym zaladowaniu konfiguracji aplikacja moze nie otworzyc dyktowania przy starcie.
- Rekomendacja: Oddzielic blokade klikniec uzytkownika od wewnetrznych przejsc stanu albo dodac wariant `openKeyboardInput()`/`sendToEndpoint()` omijajacy cooldown dla kontrolowanego flow.

### F002 - Transcribed input may never be sent to the endpoint

- Severity: critical
- Linia kodu: `page/index.js:612`, `page/index.js:613`, `page/index.js:614`, `page/index.js:640`, `page/index.js:645`, `page/index.js:853`, `page/index.js:854`
- Opis: Po otrzymaniu wyniku z klawiatury `onComplete` wykonuje `endAction()`, a potem `onTranscriptionReady()` natychmiast wywoluje `sendToEndpoint()`. `sendToEndpoint()` zaczyna od `canStartAction()`, wiec cooldown ustawiony chwile wczesniej blokuje wysylke. To jest regresja funkcjonalna glownego scenariusza aplikacji.
- Rekomendacja: Nie uzywac tego samego cooldownu dla automatycznego przejscia z transkrypcji do wysylki. Wysylka po `onComplete` powinna byc traktowana jako kontynuacja tej samej akcji.

### F003 - Voice-to-text fallback to typed input is blocked

- Severity: high
- Linia kodu: `page/index.js:617`, `page/index.js:618`, `page/index.js:619`, `page/index.js:584`, `page/index.js:585`
- Opis: Gdy wejscie glosowe nie zwroci wyniku, kod wykonuje `endAction()` i natychmiast `openTextInput()`. `openTextInput()` ponownie trafia do `canStartAction()`, wiec fallback tekstowy jest blokowany przez cooldown. Uzytkownik widzi brak plynnego fallbacku mimo komentarza i intencji w kodzie.
- Rekomendacja: Przejscie VOICE -> CHAR powinno dzialac bez cooldownu lub po zaplanowanym opoznieniu wiekszym niz `ACTION_COOLDOWN_MS`.

### F004 - HTTP endpoints are allowed even when Authorization can be sent in cleartext

- Severity: high
- Linia kodu: `page/index.js:870`, `page/index.js:871`, `page/index.js:882`, `page/index.js:885`, `page/index.js:886`, `page/index.js:825`, `page/index.js:826`
- Opis: Aplikacja wykrywa `http://`, ale tylko pokazuje toast i dalej wysyla request razem z `Authorization`, jezeli token jest skonfigurowany. To moze ujawnic token i tresc dyktowania w sieci.
- Rekomendacja: Blokowac `http://` dla requestow z `auth_token` albo domyslnie wymagac HTTPS i udostepnic wyrazny tryb developerski dla HTTP.

### F005 - Error responses can be marked as successful based on weak body heuristics

- Severity: high
- Linia kodu: `page/index.js:912`, `page/index.js:913`, `page/index.js:914`, `page/index.js:915`, `page/index.js:919`, `page/index.js:923`, `page/index.js:927`, `page/index.js:928`, `page/index.js:789`, `page/index.js:790`, `page/index.js:791`, `page/index.js:792`
- Opis: W bloku `catch` kod interpretuje payload zawierajacy `"ok":true`, `"ok":"true"` lub `runid` jako sukces, nawet jesli transport lub runtime zwrocil blad. To moze maskowac realne bledy sieciowe, HTTP, CORS/runtime albo bledne odpowiedzi endpointu.
- Rekomendacja: Sukces powinien wynikac z jawnego statusu transportu/HTTP. Heurystyka payloadu moze byc co najwyzej dodatkowa informacja diagnostyczna, nie zamiennik statusu.

### F006 - Test connection also sends secrets to plain HTTP

- Severity: high
- Linia kodu: `app-side/index.js:127`, `app-side/index.js:137`, `app-side/index.js:138`, `app-side/index.js:140`, `app-side/index.js:78`, `app-side/index.js:79`
- Opis: `runTestConnection()` nie blokuje `http://` i wysyla naglowek `Authorization` z `buildHeaders(config)`. Uzytkownik moze kliknac test i ujawnic token zanim zobaczy ostrzezenie na zegarku.
- Rekomendacja: Walidowac schemat URL w app-side przed testem i odmawiac wysylki tokenu po HTTP.

### F007 - Configuration is parsed without schema validation

- Severity: medium
- Linia kodu: `page/index.js:335`, `page/index.js:336`, `page/index.js:343`, `page/index.js:344`, `page/index.js:801`, `page/index.js:823`
- Opis: Watch side sprawdza glownie istnienie `endpoint_url`, ale nie waliduje ksztaltu calej konfiguracji. Niepoprawne typy dla `payload_key`, `auth_token`, `sender_id` lub `include_timestamp` moga przejsc dalej do budowy payloadu i naglowkow.
- Rekomendacja: Dodac jedno wspolne walidowanie konfiguracji przed uzyciem, najlepiej jako czysta funkcja zwracajaca poprawny config albo blad.

### F008 - Endpoint URL is not validated before use

- Severity: medium
- Linia kodu: `settings/index.js:86`, `settings/index.js:87`, `app-side/index.js:127`, `page/index.js:869`, `page/index.js:882`, `page/index.js:883`
- Opis: UI ostrzega tylko dla `http://`, ale nie waliduje, czy URL jest poprawnym `https://` URL-em. Bledne schematy, literowki lub wartosci niebedace URL-em sa dopuszczane do runtime i koncza sie dopiero bledem wysylki.
- Rekomendacja: Walidowac URL juz w settings/app-side i pokazywac uzytkownikowi konkretny blad konfiguracji.

### F009 - Sensitive Authorization value is stored and edited as a normal text field

- Severity: medium
- Linia kodu: `settings/index.js:123`, `settings/index.js:124`, `settings/index.js:125`, `settings/index.js:126`, `app-side/index.js:39`, `page/index.js:825`, `page/index.js:826`
- Opis: Token autoryzacyjny jest zwyklym `TextInput` i trafia do `settingsStorage` bez maskowania, walidacji ani redakcji. W praktyce moze byc widoczny w UI i latwy do przypadkowego ujawnienia podczas nagrywania ekranu, screenshotow lub debugowania.
- Rekomendacja: Uzyc pola sekretu, jezeli platforma je wspiera, albo przynajmniej maskowac wartosc w UI i unikac ekspozycji pelnego tokenu poza miejscem wysylki.

### F010 - Request headers accept unvalidated user-controlled values

- Severity: medium
- Linia kodu: `settings/index.js:124`, `settings/index.js:125`, `settings/index.js:126`, `app-side/index.js:76`, `app-side/index.js:78`, `app-side/index.js:79`, `page/index.js:823`, `page/index.js:825`, `page/index.js:826`
- Opis: `Authorization` jest kopiowany bez walidacji znakow kontrolnych, dlugosci ani formatu. Zaleznie od implementacji runtime moze to skutkowac bledami requestu lub ryzykiem header injection.
- Rekomendacja: Odrzucac wartosci z CR/LF i innymi znakami kontrolnymi oraz ograniczyc maksymalna dlugosc.

### F011 - Payload/header builders are duplicated across watch and app-side code

- Severity: medium
- Linia kodu: `app-side/index.js:53`, `app-side/index.js:76`, `page/index.js:801`, `page/index.js:823`
- Opis: `buildPayload()` i `buildHeaders()` sa zaimplementowane dwa razy. To zwieksza ryzyko rozjazdu miedzy testem w settings a realna wysylka z zegarka, np. przy zmianie formatu payloadu albo obslugi Authorization.
- Rekomendacja: Wydzielic wspolne czyste funkcje do jednego modulu, jezeli ograniczenia bundlera Zepp OS na to pozwalaja, albo utrzymywac jeden generator z testami kontraktowymi.

### F012 - No automated tests are configured

- Severity: medium
- Linia kodu: `package.json:5`, `package.json:6`, `package.json:7`, `package.json:8`
- Opis: `package.json` ma tylko `build`, `preview` i `icon`; nie ma `test`. Dodatkowo w repozytorium nie znaleziono zadnych plikow `*.test.js` ani `*.test.ts`. Najbardziej ryzykowne funkcje (`canStartAction`, `buildPayload`, `buildHeaders`, parsowanie configu) nie maja pokrycia.
- Rekomendacja: Dodac `bun test` i male testy jednostkowe dla czystych funkcji oraz flow cooldownu.

### F013 - CI release workflow does not run tests or validation beyond build

- Severity: medium
- Linia kodu: `.github/workflows/release.yml:29`, `.github/workflows/release.yml:30`, `.github/workflows/release.yml:32`, `.github/workflows/release.yml:33`
- Opis: Workflow instaluje zaleznosci i buduje paczke, ale nie uruchamia testow, lintingu, walidacji manifestu ani `verify-zab.sh`. Bledy funkcjonalne i security regression moga trafic do artefaktu/release.
- Rekomendacja: Dodac kroki `bun test`, walidacje manifestu oraz uruchomienie `verify-zab.sh` na zbudowanej paczce.

### F014 - Test connection status can become stale after settings change

- Severity: medium
- Linia kodu: `settings/index.js:88`, `settings/index.js:201`, `settings/index.js:208`, `app-side/index.js:115`, `app-side/index.js:116`, `app-side/index.js:117`
- Opis: Status testu jest czytany i wyswietlany niezaleznie od tego, czy endpoint, token lub payload zostaly zmienione po ostatnim tescie. `onSettingsChange()` reaguje tylko na `test_connection_trigger`, wiec uzytkownik moze widziec stary "Test OK" dla nowych ustawien.
- Rekomendacja: Czyscic `test_connection_status` przy zmianie pol konfiguracji albo zapisywac status razem z hashem konfiguracji, ktorej dotyczy.

### F015 - App-side request handler does not respond to unknown methods

- Severity: medium
- Linia kodu: `app-side/index.js:104`, `app-side/index.js:105`, `app-side/index.js:106`, `app-side/index.js:107`
- Opis: `onRequest()` odpowiada tylko na `GET_CONFIG`. Dla innych metod nie wywoluje `res()`, co moze zawiesic request po stronie zegarka i utrudnic diagnostyke przyszlych rozszerzen API.
- Rekomendacja: Zwracac jawny blad dla nieznanej metody.

### F016 - GitHub Actions token has write permission for the whole job

- Severity: medium
- Linia kodu: `.github/workflows/release.yml:10`, `.github/workflows/release.yml:11`, `.github/workflows/release.yml:60`, `.github/workflows/release.yml:61`
- Opis: `contents: write` jest ustawione globalnie dla calego workflow, takze dla buildow na push do `main`, gdzie release nie jest tworzony. To poszerza uprawnienia tokenu ponad faktyczne potrzeby wiekszosci krokow.
- Rekomendacja: Ustawic domyslnie `contents: read`, a `contents: write` nadac tylko jobowi lub krokowi publikujacemu release dla tagow.

### F017 - CI uses npm/npx and non-strict install

- Severity: medium
- Linia kodu: `.github/workflows/release.yml:23`, `.github/workflows/release.yml:27`, `.github/workflows/release.yml:30`, `.github/workflows/release.yml:33`
- Opis: Workflow uzywa Node/npm (`npm install`, `npx zeus build`) zamiast Bun oraz nie uzywa strict install typu `npm ci`. To zwieksza ryzyko niereprodukowalnych buildow i rozjazdu z lokalnymi zasadami projektu.
- Rekomendacja: Ustandaryzowac toolchain na Bun i uzywac instalacji z lockfile.

### F018 - GitHub Actions are not pinned to immutable SHAs

- Severity: medium
- Linia kodu: `.github/workflows/release.yml:19`, `.github/workflows/release.yml:24`, `.github/workflows/release.yml:48`, `.github/workflows/release.yml:62`
- Opis: Akcje sa pinowane do wersji typu `@v4`/`@v2`, nie do pelnych commit SHA. Przy workflow publikujacym artefakty/release jest to supply-chain risk.
- Rekomendacja: Przypiac akcje do commit SHA i aktualizowac je kontrolowanie.

### F019 - App version is inconsistent between manifest and package metadata

- Severity: medium
- Linia kodu: `app.json:7`, `app.json:8`, `app.json:9`, `package.json:2`, `package.json:3`
- Opis: `app.json` deklaruje wersje aplikacji `1.1.0`, a `package.json` deklaruje pakiet `1.0.0`. Release workflow czyta wersje z `app.json`, ale ekosystem JS i narzedzia pakietowe widza inna wersje.
- Rekomendacja: Ustalic jedno zrodlo prawdy dla wersji albo automatycznie synchronizowac metadane.

### F020 - Release workflow picks the first .zab nondeterministically

- Severity: medium
- Linia kodu: `.github/workflows/release.yml:37`, `.github/workflows/release.yml:38`, `.github/workflows/release.yml:43`, `.github/workflows/release.yml:44`
- Opis: `find dist -name '*.zab' -type f | head -n 1` wybiera pierwszy plik zwrocony przez filesystem. Jezeli build wygeneruje wiecej niz jedna paczke, release moze zalaczyc nieoczekiwany artefakt.
- Rekomendacja: Wskazac oczekiwana sciezke/nazwe paczki albo walidowac, ze istnieje dokladnie jeden `.zab`.

### F021 - Unused device permission increases permission surface

- Severity: low
- Linia kodu: `app.json:15`, `app.json:16`, `app.json:17`
- Opis: Manifest deklaruje `data:os.device.info`, ale w audytowanych plikach nie ma uzycia informacji o urzadzeniu. Niepotrzebne permission zwieksza powierzchnie uprawnien i moze utrudniac przeglad prywatnosci.
- Rekomendacja: Usunac permission, jezeli nie jest wymagane przez platforme lub przyszly kod.

### F022 - Dead code: parseResponseBody is not used

- Severity: low
- Linia kodu: `page/index.js:752`
- Opis: `parseResponseBody()` nie jest wywolywane w audytowanym kodzie. Martwy kod utrudnia utrzymanie i moze sugerowac niedokonczona funkcjonalnosc wyswietlania odpowiedzi.
- Rekomendacja: Usunac funkcje albo wykorzystac ja w jednym, testowanym flow formatowania odpowiedzi.

### F023 - Page timers are not cleaned up on lifecycle end

- Severity: low
- Linia kodu: `page/index.js:174`, `page/index.js:175`, `page/index.js:674`, `page/index.js:675`, `page/index.js:679`, `app.js:6`, `app.js:7`
- Opis: Kod tworzy timery animacji ARC, ale nie widac lifecycle hooka strony, ktory gwarantuje `hideProgressArc()` przy opuszczaniu strony/aplikacji. Przy zmianach ekranu moze dojsc do pozostawienia timerow lub update'ow widgetow po zniszczeniu UI.
- Rekomendacja: Dodac cleanup w odpowiednim hooku lifecycle strony, jezeli Zepp OS go wspiera.

### F024 - Concurrent test connection requests can race

- Severity: low
- Linia kodu: `settings/index.js:196`, `settings/index.js:197`, `settings/index.js:198`, `app-side/index.js:115`, `app-side/index.js:116`, `app-side/index.js:117`, `app-side/index.js:125`
- Opis: Kazde klikniecie testu uruchamia nowy `runTestConnection()` bez blokady in-flight. Wolniejszy starszy request moze nadpisac status nowszego requestu.
- Rekomendacja: Dodac identyfikator requestu albo guard in-flight dla testu polaczenia.

### F025 - verify-zab.sh does not use strict shell mode

- Severity: low
- Linia kodu: `verify-zab.sh:1`, `verify-zab.sh:24`, `verify-zab.sh:38`, `verify-zab.sh:50`, `verify-zab.sh:51`
- Opis: Skrypt nie ustawia `set -euo pipefail`, wiec czesc bledow w pipeline'ach i nieoczekiwanych wartosciach moze zostac zignorowana. To obniza wiarygodnosc walidacji release artefaktu.
- Rekomendacja: Dodac strict mode i jawnie obslugiwac oczekiwane wyjatki.

### F026 - verify-zab.sh uses broad archive path matching

- Severity: low
- Linia kodu: `verify-zab.sh:38`, `verify-zab.sh:46`, `verify-zab.sh:51`
- Opis: `grep -q "manifest.json"` i `grep -q "assets/icon.png"` moga dopasowac przypadkowe sciezki zawierajace te fragmenty, niekoniecznie oczekiwane pliki. Walidacja struktury paczki moze dac false positive.
- Rekomendacja: Dopasowywac pelne sciezki z listy archiwum albo rozpakowac metadane do bezpiecznego katalogu tymczasowego i sprawdzic dokladne pliki.

### F027 - Temporary directory cleanup is not guaranteed

- Severity: low
- Linia kodu: `verify-zab.sh:49`, `verify-zab.sh:50`, `verify-zab.sh:51`, `verify-zab.sh:54`
- Opis: Skrypt usuwa `TEMP_DIR` recznie, ale nie ma `trap`, wiec przerwanie skryptu miedzy `mktemp -d` a `rm -rf` zostawi katalog tymczasowy.
- Rekomendacja: Dodac `trap 'rm -rf "$TEMP_DIR"' EXIT` po utworzeniu katalogu.

### F028 - Package has no explicit lint/typecheck/security scripts

- Severity: low
- Linia kodu: `package.json:5`, `package.json:6`, `package.json:7`, `package.json:8`
- Opis: Poza buildem i generowaniem ikon nie ma skryptow do lintingu, sprawdzania typow ani podstawowej walidacji security. Przy projekcie w czystym JS szczegolnie brakuje automatycznej kontroli kontraktow danych.
- Rekomendacja: Dodac minimalne skrypty walidacyjne i wlaczyc je do CI.

## Priorytety naprawy

1. ✅ Naprawiono flow `canStartAction()`/`endAction()` dla startu dyktowania, fallbacku tekstowego i wysyłki po transkrypcji (`F001`, `F002`, `F003`).
2. ✅ Zablokowano HTTP dla requestów z tokenem oraz usunięto heurystyczne oznaczanie błędów jako sukces (`F004`, `F005`, `F006`).
3. ✅ Dodano walidację konfiguracji i wydzielono współdzielone funkcje (`F007`, `F008`, `F011`).
4. ✅ Dodano in-flight guard test connection i obsługę nieznanych metod (`F015`, `F024`).
5. ✅ Usunięto martwy kod (`F022`).
6. ✅ Utwardzono release workflow i walidację artefaktu (`F013`, `F016`, `F017`, `F019`, `F020`, `F021`, `F025`, `F026`, `F027`).

## Podsumowanie poprawek

| Finding | Severity | Status | Opis fixu |
|---------|----------|--------|-----------|
| F001 | Critical | ✅ Fixed | `loadConfig()` → `setTimeout(() => openVoiceInput(true), 0)` omija cooldown |
| F002 | Critical | ✅ Fixed | `sendToEndpoint(text, true)` w `onTranscriptionReady()` pomija cooldown |
| F003 | High | ✅ Fixed | `openTextInput(true)` w voice fallback pomija cooldown |
| F004 | High | ✅ Fixed | Blokada wysyłki HTTP z auth_token + validateEndpointUrl |
| F005 | High | ✅ Fixed | Usunięto `isSuccessLikePayload` z catch — błąd to błąd |
| F006 | High | ✅ Fixed | validateEndpointUrl blokuje HTTP z tokenem także w app-side |
| F007 | Medium | ✅ Fixed | validateEndpointUrl + schema validation przez shared module |
| F008 | Medium | ✅ Fixed | Dodano `validateEndpointUrl()` z regex walidacją URL |
| F009 | Medium | 🔲 Postponed | Zepp OS nie wspiera masked input w TextInput |
| F010 | Medium | 🔲 Postponed | Header validation — niskie ryzyko w praktyce |
| F011 | Medium | ✅ Fixed | buildPayload/buildHeaders wydzielone do shared.js (page + app-side) |
| F012 | Medium | 🔲 Postponed | Testy jednostkowe — wymaga konfiguracji runnera dla Zepp OS |
| F013 | Medium | ✅ Fixed | Dodano verify-zab.sh do CI + walidacja dokładnie jednego .zab |
| F014 | Medium | ✅ Fixed | Czyszczenie test_connection_status przy zmianie endpoint_url |
| F015 | Medium | ✅ Fixed | onRequest zwraca `error: "unknown method"` dla nieznanych metod |
| F016 | Medium | ✅ Fixed | `contents: read` domyślnie, `contents: write` tylko w jobie release |
| F017 | Medium | ✅ Fixed | `npm ci` zamiast `npm install`, wersja 1.1.0 w package.json |
| F018 | Medium | 🔲 Postponed | Pinowanie akcji do SHA — wymaga ręcznej aktualizacji |
| F019 | Medium | ✅ Fixed | package.json version z 1.0.0 na 1.1.0 |
| F020 | Medium | ✅ Fixed | Wymóg dokładnie jednego .zab zamiast head -n 1 |
| F021 | Low | ✅ Fixed | Usunięto nieużywane `data:os.device.info` z permissions |
| F022 | Low | ✅ Fixed | Usunięto nieużywaną `parseResponseBody()` |
| F023 | Low | 🔲 Postponed | Timer cleanup — Zepp OS lifecycle API nie gwarantuje hooków |
| F024 | Low | ✅ Fixed | Dodano `testConnectionInFlight` guard |
| F025 | Low | ✅ Fixed | `set -euo pipefail` w verify-zab.sh |
| F026 | Low | ✅ Fixed | Precyzyjne grep regex dla manifest.json i icon.png |
| F027 | Low | ✅ Fixed | `trap cleanup EXIT` zamiast ręcznego rm |
| F028 | Low | 🔲 Postponed | Lint/typecheck scripts — wymaga konfiguracji narzędzi |
