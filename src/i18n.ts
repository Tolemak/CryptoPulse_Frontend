import { createContext, useContext } from 'react';

export type Lang = 'pl' | 'en';

const translations = {
  pl: {
    locale: 'pl-PL',
    app: {
      title: 'CryptoPulse',
      subtitle: 'Ceny z kilku giełd, pobierane co godzinę, z alertami webhookowymi.',
    },
    footer: {
      portfolio: 'Kamil Gałkowski · portfolio',
      source: 'Kod na GitHubie:',
    },
    prices: {
      title: 'Ceny',
      loading: 'Ładowanie cen…',
      error: 'Nie udało się połączyć z API: {error}',
      stale: 'Brak połączenia z API — ceny z {time}, ponawiam automatycznie.',
      staleUnknown: 'Brak połączenia z API — ceny mogą być nieaktualne, ponawiam automatycznie.',
      unavailable: 'Brak dostępnych cen w tej chwili — pokazuję ostatnie znane, ponawiam automatycznie.',
      empty: 'Brak jeszcze danych — backend odpytuje giełdy cyklicznie (app:poll-prices). Uruchom raz, dalej odświeży się samo.',
      updated: 'Zaktualizowano {time}',
      age: 'sprzed {age}',
      ageUnknown: 'wiek nieznany',
      ath: 'Szczyt: {price} ({date})',
      athUnavailable: 'Brak danych o szczycie',
      refresh: 'Odśwież',
      refreshing: 'Odświeżanie…',
      refreshed: 'Ceny odświeżone.',
      refreshCooldown: 'Odśwież ({seconds}s)',
      refreshNotice: 'Ktoś już niedawno odświeżył — spróbuj ponownie za chwilę.',
      showMore: 'Pokaż pozostałe ({count})',
      showLess: 'Pokaż mniej',
    },
    board: {
      coin: 'Krypto',
      median: 'Mediana',
      spread: 'Rozrzut',
      fromAth: 'Od szczytu',
      legend: 'Ceny w USD. Najtańsza giełda w wierszu świeci na zielono.',
      cheapest: 'najtaniej',
    },
    bar: {
      exchanges: 'giełdy',
      refreshed: 'odświeżono',
      pairs: 'pary',
      api: 'API',
      offline: 'brak połączenia',
    },
  },
  en: {
    locale: 'en-US',
    app: {
      title: 'CryptoPulse',
      subtitle: 'Prices from several exchanges, fetched every hour, with webhook alerts.',
    },
    footer: {
      portfolio: 'Kamil Gałkowski · portfolio',
      source: 'Source on GitHub:',
    },
    prices: {
      title: 'Prices',
      loading: 'Loading prices…',
      error: 'Could not reach the API: {error}',
      stale: 'Cannot reach the API — showing prices from {time}, retrying automatically.',
      staleUnknown: 'Cannot reach the API — prices may be out of date, retrying automatically.',
      unavailable: 'No prices are available now — showing the last known ones, retrying automatically.',
      empty: 'No price data yet — the backend polls exchanges on a schedule (app:poll-prices). Run it once, then this refreshes automatically.',
      updated: 'Updated {time}',
      age: '{age} old',
      ageUnknown: 'age unknown',
      ath: 'ATH: {price} ({date})',
      athUnavailable: 'No ATH data yet',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      refreshed: 'Prices refreshed.',
      refreshCooldown: 'Refresh ({seconds}s)',
      refreshNotice: 'A refresh was already requested recently — try again shortly.',
      showMore: 'Show the rest ({count})',
      showLess: 'Show less',
    },
    board: {
      coin: 'Coin',
      median: 'Median',
      spread: 'Spread',
      fromAth: 'From ATH',
      legend: 'Prices in USD. The cheapest exchange in each row lights up green.',
      cheapest: 'cheapest',
    },
    bar: {
      exchanges: 'exchanges',
      refreshed: 'refreshed',
      pairs: 'pairs',
      api: 'API',
      offline: 'offline',
    },
  },
};

export type LangContextType = {
  lang: Lang;
  setLang: (lang: Lang) => void;
};

export const LangContext = createContext<LangContextType>({
  lang: 'en',
  setLang: () => {},
});

const useLang = () => useContext(LangContext);

export const useT = () => {
  const { lang } = useLang();
  return translations[lang];
};

export type Translation = ReturnType<typeof useT>;
