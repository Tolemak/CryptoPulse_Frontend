# CryptoPulse Frontend

[![status: done](https://img.shields.io/badge/status-done-blue)](https://github.com/Tolemak/CryptoPulse_Frontend)

[English version](README.md)

Ticker cen do [CryptoPulse_BackendDemo](https://github.com/Tolemak/CryptoPulse_BackendDemo): zagregowane ceny z przyciskiem ręcznego odświeżania. Serwer pyta giełdy raz na godzinę, a strona pyta API co 15 s, więc ceny mogą mieć około godziny. Para bez nowych notowań może zachować starszą cenę (do 6 h); gdy cena ma ponad 65 minut, jej wiersz pokazuje wiek (albo że wiek jest nieznany, gdy API poda nieprawidłowy czas). React + TypeScript + Vite, PL/EN. [crypto-pulse.tolemak.pl](https://crypto-pulse.tolemak.pl/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark-pl.webp">
  <img alt="Tablica cen z medianą, notowaniami z Binance, Coinbase i Kraken, rozrzutem i odległością od szczytu, na przykładowych danych" src="docs/board-light-pl.webp" width="1000">
</picture>

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
```

Potrzebuje działającego backendu, jego adres idzie do `VITE_API_BASE_URL` (skopiuj `.env.example` do `.env`, wskazuje na `http://localhost:8000`; build kończy się błędem, gdy nie jest ustawiona). Build automatycznie wyprowadza `connect-src` w `dist/.htaccess` z tej wartości.

Ceny poniżej 100 USD mają do 5 cyfr znaczących i co najmniej 2 miejsca po przecinku (różne ceny giełd nie wyglądają tak samo, a monety poniżej centa, np. SHIB, nie zamieniają się w 0,00 USD), a od 100 USD 2 miejsca. Liczby i daty mają format języka wybranego na stronie. Komórki tablicy mają gołe liczby, bo waluta jest podana raz w jej legendzie.

Uwagi:

- Przyciski języka i motywu są we wspólnym pasku statusu `<tolemak-bar>` (`src/tolemak-bar`): zwykłe custom elements bez zależności, więc ten sam plik działa w React, Twig i statycznych stronach; kolory pochodzą ze strony hosta przez właściwości `--tb-*`. Style są konstruowane (`CSSStyleSheet`) zamiast tagów `<style>`, żeby pasek działał też przy ścisłym CSP `style-src`. `langList()` jest metodą, a nie getterem, bo React 19 przypisuje atrybuty jako właściwości, gdy element ma właściwość o tej nazwie.
- Pasek tylko ogłasza wybór języka (zdarzenie `tolemak-lang`), bo tłumaczenia należą do aplikacji. Zdarzenie motywu (`tolemak-theme`) jest anulowalne: aplikacje z własnym stanem motywu (ta, `ThemeProvider`) anulują je i same stosują motyw, co zachowuje animację radialną. Gdy storage jest wyłączony, wybór trwa do przeładowania.
- `usePrices` odpytuje co 15 s i ma 60 s cooldown ręcznego odświeżenia (odliczanie jest zaokrąglane w górę, więc rozpoczęta sekunda pokazuje się jako pełna). W trakcie ręcznego odświeżania odpytywanie nie startuje. Zapytanie bez odpowiedzi kończy się po 10 s (ręczne odświeżenie po 30 s) i liczy się jako brak połączenia. Efekt wywołuje asynchroniczne `load()` bezpośrednio; nic nie jest ustawiane przed pierwszym `await`, czego reguła lint `react/set-state-in-effect` nie widzi przez wywołanie, stąd `oxlint-disable-next-line`.
- Kropka pulsu miga raz przy każdym nowym komplecie cen; gdy API jest niedostępne, odpowiada błędem albo zwraca pustą listę, ostatnie ceny zostają, a tablica przygasa jak panel bez zasilania; pusta lista i odpowiedź 503 (brak świeżych cen) mają osobny komunikat, inny niż przy braku połączenia. Wygląd to tablica kursów walut: panel LCD w jasnym motywie, czerwona tablica LED w ciemnym.

Po zielonych testach na `main` CI pakuje zbudowany `dist/` jako `ghcr.io/tolemak/cryptopulse-frontend-static:<sha commita>` (obraz `FROM scratch` z plikami w `/site`) z podpisanym poświadczeniem pochodzenia builda. Serwer sam go pobiera, weryfikuje poświadczenie i podmienia stronę jednym ruchem; CI nigdy się z nim nie łączy.
