# CryptoPulse Frontend

[![status: done](https://img.shields.io/badge/status-done-blue)](https://github.com/Tolemak/CryptoPulse_Frontend)

[Polska wersja](README.pl.md)

Price ticker for [CryptoPulse_BackendDemo](https://github.com/Tolemak/CryptoPulse_BackendDemo): aggregated prices with a manual refresh button. The server asks the exchanges once an hour and the page asks the API every 15 s, so prices can be about an hour old. A pair without new quotes can keep an older price (up to 6 h); once a price is older than 65 minutes its row shows the age (or that the age is unknown when the API sends an invalid time). React + TypeScript + Vite, PL/EN. [crypto-pulse.tolemak.pl](https://crypto-pulse.tolemak.pl/)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark-en.webp">
  <img alt="Price board with the median, Binance, Coinbase and Kraken quotes, spread and distance from the all-time high, on sample data" src="docs/board-light-en.webp" width="1000">
</picture>

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
```

Needs the backend running; its address goes in `VITE_API_BASE_URL` (copy `.env.example` to `.env`, it points at `http://localhost:8000`; the build fails when it is unset). The build derives `connect-src` in `dist/.htaccess` from this value automatically.

Prices below $100 are shown with up to 5 significant digits and at least 2 decimals (so exchanges that differ do not look the same and sub-cent coins such as SHIB do not collapse to $0.00), prices from $100 up with 2 decimals. Numbers and dates follow the language chosen on the page. The board cells carry bare numbers because the currency is stated once in its legend.

Notes:

- The language and theme buttons live in the shared `<tolemak-bar>` status bar (`src/tolemak-bar`): plain custom elements with no dependencies, so the same file works in React, Twig and static pages; colors come from the host page through `--tb-*` custom properties. Its stylesheets are constructed (`CSSStyleSheet`) instead of `<style>` tags so it also works under a strict `style-src` CSP. `langList()` is a method, not a getter, because React 19 assigns attributes as properties when the element has one of that name.
- The bar only announces the language choice (`tolemak-lang` event), since the translations belong to the app. The theme event (`tolemak-theme`) is cancelable: apps with their own theme state (this one, `ThemeProvider`) cancel it and apply the theme themselves, which keeps the radial animation. If storage is disabled the choice lasts until reload.
- `usePrices` polls every 15 s with a 60 s manual refresh cooldown (the countdown is rounded up, so a started second still shows as a full one). No poll starts while a manual refresh runs. A request without an answer ends after 10 s (a manual refresh after 30 s) and counts as a lost connection. The effect calls the async `load()` directly; nothing is set before the first `await`, which the `react/set-state-in-effect` lint rule cannot see across the call, hence the `oxlint-disable-next-line` there.
- The pulse dot flashes once each time new prices arrive; when the API is unreachable, answers with an error or returns an empty list, the last prices stay up and the board dims like a panel that lost power; an empty list or a 503 (no fresh prices) gets its own message, not the lost connection one. The look is a currency-exchange rate board: an LCD panel in the light theme, a red LED board in the dark one.

After the checks pass on `main`, CI packages the built `dist/` as `ghcr.io/tolemak/cryptopulse-frontend-static:<commit sha>` (a `FROM scratch` image with the files in `/site`) with a signed build provenance attestation. The server pulls it, verifies the attestation and swaps the site in one step; CI never connects to it.
