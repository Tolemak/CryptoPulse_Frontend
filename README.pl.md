# CryptoPulse Frontend

[![status: done](https://img.shields.io/badge/status-done-blue)](https://github.com/Tolemak/CryptoPulse_Frontend)

[English version](README.md)

Strona, która porównuje na jednej tablicy ceny kryptowalut z Binance, Coinbase i Kraken, po polsku i po angielsku. Serwer zbiera ceny raz na godzinę, a przycisk odświeża je na żądanie. Zbudowana w React, TypeScript i Vite; API jest w [CryptoPulse_BackendDemo](https://github.com/Tolemak/CryptoPulse_BackendDemo).

**Demo na żywo: [crypto-pulse.tolemak.pl](https://crypto-pulse.tolemak.pl/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark-pl.webp">
  <img alt="Tablica cen z medianą, notowaniami z Binance, Coinbase i Kraken, rozrzutem i odległością od szczytu, na przykładowych danych" src="docs/board-light-pl.webp" width="1000">
</picture>

## Uruchomienie

Najpierw uruchom backend, potem skopiuj `.env.example` do `.env`. `VITE_API_BASE_URL` w tym pliku to adres backendu: domyślnie `http://localhost:8000`, a build kończy się błędem, gdy nie jest ustawiony.

```bash
npm install
npm run dev
```

Testy, lint i build produkcyjny:

```bash
npm test
npm run lint
npm run build
```

Jak to działa w środku: [notatki techniczne](docs/notes.pl.md).
