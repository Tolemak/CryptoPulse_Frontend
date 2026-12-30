# Technical notes

[Back to the README](../README.md) · [Polska wersja](notes.pl.md)

## Price age

- The server asks the exchanges once an hour and the page asks the API every 15 s, so prices can be about an hour old.
- A pair without new quotes can keep an older price, up to 6 h.
- Once a price is older than 65 minutes, its row shows the age, or says that the age is unknown when the API sends an invalid time.

## Number format

- Prices below $100 have up to 5 significant digits and at least 2 decimals. This way exchanges that differ do not look the same, and coins worth less than a cent, such as SHIB, do not collapse to $0.00.
- Prices from $100 up have 2 decimals.
- Numbers and dates follow the language chosen on the page.
- The board cells carry bare numbers, because the currency is stated once in the board legend.

## Fetching prices

- `usePrices` polls every 15 s. A manual refresh has a 60 s cooldown; the countdown is rounded up, so a started second still shows as a full one.
- No poll starts while a manual refresh runs.
- A request without an answer ends after 10 s (a manual refresh after 30 s) and counts as a lost connection.
- The effect calls the async `load()` directly. Nothing is set before the first `await`, but the `react/set-state-in-effect` lint rule cannot see that across the call, hence the `oxlint-disable-next-line` there.

## Board look and states

- The look is a currency-exchange rate board: an LCD panel in the light theme, a red LED board in the dark one.
- The pulse dot flashes once each time new prices arrive.
- When the API is unreachable, answers with an error or returns an empty list, the last prices stay up and the board dims like a panel that lost power.
- An empty list or a 503 (no fresh prices) gets its own message, different from the lost connection one.

## Status bar

- The language and theme buttons live in the shared `<tolemak-bar>` status bar ([`src/tolemak-bar`](../src/tolemak-bar)). It uses plain custom elements with no dependencies, so the same file works in React, Twig and static pages.
- Colors come from the host page through `--tb-*` custom properties.
- The stylesheets are constructed (`CSSStyleSheet`) instead of `<style>` tags, so the bar also works under a strict `style-src` CSP.
- `langList()` is a method, not a getter, because React 19 assigns attributes as properties when the element has a property of that name.
- The bar only announces the language choice (`tolemak-lang` event), because the translations belong to the app.
- The theme event (`tolemak-theme`) is cancelable. Apps with their own theme state (this one, `ThemeProvider`) cancel it and apply the theme themselves, which keeps the radial animation.
- If storage is disabled, the choice lasts until reload.

## Build and deployment

- The build derives `connect-src` in `dist/.htaccess` from `VITE_API_BASE_URL` automatically.
- After the checks pass on `main`, CI packages the built `dist/` as `ghcr.io/tolemak/cryptopulse-frontend-static:<commit sha>`: a `FROM scratch` image with the files in `/site` and a signed build provenance attestation.
- The server pulls the image, verifies the attestation and swaps the site in one step. CI never connects to the server.
