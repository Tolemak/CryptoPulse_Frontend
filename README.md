# CryptoPulse Frontend

[![status: done](https://img.shields.io/badge/status-done-blue)](https://github.com/Tolemak/CryptoPulse_Frontend)

[Polska wersja](README.pl.md)

A web page that compares cryptocurrency prices from Binance, Coinbase and Kraken on one board, in English and Polish. The server collects prices once an hour, and a button refreshes them on demand. Built with React, TypeScript and Vite; the API is in [CryptoPulse_BackendDemo](https://github.com/Tolemak/CryptoPulse_BackendDemo).

**Live demo: [crypto-pulse.tolemak.pl](https://crypto-pulse.tolemak.pl/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark-en.webp">
  <img alt="Price board with the median, Binance, Coinbase and Kraken quotes, spread and distance from the all-time high, on sample data" src="docs/board-light-en.webp" width="1000">
</picture>

## Run it

Start the backend first, then copy `.env.example` to `.env`. `VITE_API_BASE_URL` in that file is the backend address: `http://localhost:8000` by default, and the build fails when it is not set.

```bash
npm install
npm run dev
```

Checks and the production build:

```bash
npm test
npm run lint
npm run build
```

How it works inside: [technical notes](docs/notes.md).
