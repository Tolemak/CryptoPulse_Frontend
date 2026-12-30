# Notatki techniczne

[Powrót do README](../README.pl.md) · [English version](notes.md)

## Wiek cen

- Serwer pyta giełdy raz na godzinę, a strona pyta API co 15 s, więc ceny mogą mieć około godziny.
- Para bez nowych notowań może zachować starszą cenę, do 6 h.
- Gdy cena ma ponad 65 minut, jej wiersz pokazuje wiek albo informację, że wiek jest nieznany, gdy API poda nieprawidłowy czas.

## Format liczb

- Ceny poniżej 100 USD mają do 5 cyfr znaczących i co najmniej 2 miejsca po przecinku. Dzięki temu różne ceny giełd nie wyglądają tak samo, a monety warte mniej niż cent, np. SHIB, nie zamieniają się w 0,00 USD.
- Ceny od 100 USD mają 2 miejsca po przecinku.
- Liczby i daty mają format języka wybranego na stronie.
- Komórki tablicy mają gołe liczby, bo waluta jest podana raz w legendzie tablicy.

## Pobieranie cen

- `usePrices` odpytuje API co 15 s. Ręczne odświeżenie ma 60 s przerwy; odliczanie jest zaokrąglane w górę, więc rozpoczęta sekunda pokazuje się jako pełna.
- W trakcie ręcznego odświeżania odpytywanie nie startuje.
- Zapytanie bez odpowiedzi kończy się po 10 s (ręczne odświeżenie po 30 s) i liczy się jako brak połączenia.
- Efekt wywołuje asynchroniczne `load()` bezpośrednio. Nic nie jest ustawiane przed pierwszym `await`, ale reguła lint `react/set-state-in-effect` nie widzi tego przez wywołanie, stąd `oxlint-disable-next-line` w tym miejscu.

## Wygląd i stany tablicy

- Wygląd to tablica kursów walut: panel LCD w jasnym motywie, czerwona tablica LED w ciemnym.
- Kropka pulsu miga raz przy każdym nowym komplecie cen.
- Gdy API jest niedostępne, odpowiada błędem albo zwraca pustą listę, ostatnie ceny zostają, a tablica przygasa jak panel bez zasilania.
- Pusta lista i odpowiedź 503 (brak świeżych cen) mają osobny komunikat, inny niż przy braku połączenia.

## Pasek statusu

- Przyciski języka i motywu są we wspólnym pasku statusu `<tolemak-bar>` ([`src/tolemak-bar`](../src/tolemak-bar)). To zwykłe custom elements bez zależności, więc ten sam plik działa w React, Twig i na statycznych stronach.
- Kolory pochodzą ze strony, na której jest pasek, przez właściwości `--tb-*`.
- Style są konstruowane (`CSSStyleSheet`) zamiast tagów `<style>`, żeby pasek działał też przy ścisłym CSP `style-src`.
- `langList()` jest metodą, a nie getterem, bo React 19 przypisuje atrybuty jako właściwości, gdy element ma właściwość o tej nazwie.
- Pasek tylko ogłasza wybór języka (zdarzenie `tolemak-lang`), bo tłumaczenia należą do aplikacji.
- Zdarzenie motywu (`tolemak-theme`) można anulować. Aplikacje z własnym stanem motywu (ta, `ThemeProvider`) anulują je i same stosują motyw, co zachowuje animację radialną.
- Gdy storage jest wyłączony, wybór trwa do przeładowania strony.

## Build i wdrożenie

- Build automatycznie wyprowadza `connect-src` w `dist/.htaccess` z `VITE_API_BASE_URL`.
- Po zielonych testach na `main` CI pakuje zbudowany `dist/` jako `ghcr.io/tolemak/cryptopulse-frontend-static:<sha commita>`: obraz `FROM scratch` z plikami w `/site` i podpisanym poświadczeniem pochodzenia builda.
- Serwer pobiera obraz, weryfikuje poświadczenie i podmienia stronę jednym ruchem. CI nigdy nie łączy się z serwerem.
