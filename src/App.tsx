import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import { PriceTicker } from './components/PriceTicker';
import { StatusBar } from './components/StatusBar';
import { NO_PRICES_ERROR, usePrices } from './hooks/usePrices';
import { LangContext, useT, type Lang, type LangContextType } from './i18n';
import { ThemeProvider } from './contexts/ThemeContext';
import { errorNotice } from './utils/errorNotice';

function Dashboard() {
  const t = useT();
  const {
    prices,
    pricesAt,
    now,
    loading,
    error,
    refresh,
    refreshing,
    refreshBlocked,
    refreshCompleted,
    canManuallyRefresh,
    manualRefreshCooldownSeconds,
  } = usePrices();

  let refreshLabel = t.prices.refresh;
  if (refreshing) {
    refreshLabel = t.prices.refreshing;
  } else if (!canManuallyRefresh) {
    refreshLabel = t.prices.refreshCooldown.replace('{seconds}', String(manualRefreshCooldownSeconds));
  }

  let announcement = '';
  if (!refreshing) {
    const notice = errorNotice(t, error, prices.length > 0, pricesAt);
    if (refreshBlocked) {
      announcement = t.prices.refreshNotice;
    } else if (notice) {
      announcement = notice;
    } else if (refreshCompleted) {
      announcement = prices.length > 0 ? t.prices.refreshed : t.prices.empty;
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>
          <span className="pulse" key={pricesAt ?? 'waiting'} aria-hidden="true" />
          {t.app.title}
        </h1>
        <p>{t.app.subtitle}</p>
      </header>

      <section className="board-panel" aria-labelledby="prices-title">
        <div className="section-header">
          <div>
            <h2 id="prices-title">{t.prices.title}</h2>
            <p className="legend">{t.board.legend}</p>
          </div>
          <button type="button" onClick={refresh} aria-disabled={!canManuallyRefresh} className="refresh-btn">
            {refreshLabel}
          </button>
        </div>
        <p className="visually-hidden" role="status">
          {announcement}
        </p>
        {refreshBlocked && <p className="status refresh-notice">{t.prices.refreshNotice}</p>}
        <PriceTicker prices={prices} now={now} pricesAt={pricesAt} loading={loading} error={error} />
      </section>

      <footer className="app-footer">
        <a href="https://kamil-galkowski.pl" target="_blank" rel="noopener noreferrer">
          {t.footer.portfolio}
        </a>
        <span>
          {t.footer.source}{' '}
          <a href="https://github.com/Tolemak/CryptoPulse_Frontend" target="_blank" rel="noopener noreferrer">
            frontend
          </a>
          {' · '}
          <a href="https://github.com/Tolemak/CryptoPulse_BackendDemo" target="_blank" rel="noopener noreferrer">
            backend
          </a>
        </span>
      </footer>

      <StatusBar prices={prices} pricesAt={pricesAt} offline={error !== null && error !== NO_PRICES_ERROR} />
    </div>
  );
}

function readStoredLang(): Lang {
  try {
    return localStorage.getItem('lang') === 'pl' ? 'pl' : 'en';
  } catch {
    return 'en';
  }
}

function writeStoredLang(lang: Lang): void {
  try {
    localStorage.setItem('lang', lang);
  } catch {
    return;
  }
}

function App() {
  const [lang, setLangState] = useState<Lang>(readStoredLang);

  const setLang = useCallback<LangContextType['setLang']>((next) => {
    writeStoredLang(next);
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const onLang = (event: Event) => {
      const next = (event as CustomEvent<{ lang: string }>).detail.lang;
      if (next === 'pl' || next === 'en') setLang(next);
    };
    document.addEventListener('tolemak-lang', onLang);
    return () => document.removeEventListener('tolemak-lang', onLang);
  }, [setLang]);

  const contextValue = useMemo(() => ({ lang, setLang }), [lang, setLang]);

  return (
    <ThemeProvider>
      <LangContext.Provider value={contextValue}>
        <Dashboard />
      </LangContext.Provider>
    </ThemeProvider>
  );
}

export default App;
