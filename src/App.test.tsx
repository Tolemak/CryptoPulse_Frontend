import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import indexHtml from '../index.html?raw';
import * as client from './api/client';
import type { AggregatedPrice } from './types';

const livePromise = /\blive\b|na żywo|15[\s-]?(s\b|sec|sek)/i;

const sample: AggregatedPrice[] = [
  {
    pair: 'BTC_USD',
    median: 77362.5,
    breakdown: [{ exchange: 'binance', pair: 'BTC_USD', price: 77362.5, fetchedAt: '2026-01-01T00:00:00+00:00' }],
    updatedAt: new Date().toISOString(),
    athPrice: 126080,
    athDate: '2025-10-06T00:00:00+00:00',
    pctFromAth: -38.64,
    marketCap: 1_500_000_000_000,
  },
];

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(client, 'getPrices').mockResolvedValue(sample);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('App', () => {
  it('renders the fetched prices', async () => {
    render(<App />);

    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    expect(screen.getByRole('rowheader', { name: 'BTC' })).toBeDefined();
  });

  it.each([
    ['en', 'BTC 2 h 10 min old'],
    ['pl', 'BTC sprzed 2 h 10 min'],
  ])('tells the age of an old price in the row header in %s', async (lang, name) => {
    localStorage.setItem('lang', lang);
    const updatedAt = new Date(Date.now() - 130 * 60_000).toISOString();
    vi.spyOn(client, 'getPrices').mockResolvedValue([{ ...sample[0], updatedAt }]);
    render(<App />);

    expect(await screen.findByRole('rowheader', { name })).toBeDefined();
  });

  it.each([
    ['en', 'BTC age unknown'],
    ['pl', 'BTC wiek nieznany'],
  ])('marks a price without a valid time in %s', async (lang, name) => {
    localStorage.setItem('lang', lang);
    vi.spyOn(client, 'getPrices').mockResolvedValue([{ ...sample[0], updatedAt: 'broken' }]);
    render(<App />);

    expect(await screen.findByRole('rowheader', { name })).toBeDefined();
  });

  it('marks a price as old while the page stays open', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const updatedAt = new Date(Date.now() - 65 * 60_000 + 5_000).toISOString();
    vi.spyOn(client, 'getPrices').mockResolvedValue([{ ...sample[0], updatedAt }]);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    expect(document.querySelector('.price-age')).toBeNull();

    await act(() => vi.advanceTimersByTimeAsync(7_000));

    expect(document.querySelector('.price-age')?.textContent).toBe('1 h 5 min old');
  });

  it('links back to the portfolio and both repositories', () => {
    render(<App />);

    const hrefs = Array.from(document.querySelectorAll('.app-footer a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toEqual([
      'https://kamil-galkowski.pl',
      'https://github.com/Tolemak/CryptoPulse_Frontend',
      'https://github.com/Tolemak/CryptoPulse_BackendDemo',
    ]);
  });

  it.each([
    ['en', 'fetched every hour'],
    ['pl', 'pobierane co godzinę'],
  ])('promises hourly prices, not live ones, in %s', async (lang, hourly) => {
    localStorage.setItem('lang', lang);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    const header = document.querySelector('.app-header')?.textContent;
    expect(header).toContain(hourly);
    expect(header).not.toMatch(livePromise);
  });

  it('keeps live promises out of the page metadata', () => {
    const page = new DOMParser().parseFromString(indexHtml, 'text/html');
    const descriptions = ['meta[name="description"]', 'meta[property="og:description"]'].map(
      (selector) => page.querySelector(selector)?.getAttribute('content'),
    );

    for (const description of descriptions) expect(description).toContain('once an hour');
    expect(page.head.innerHTML).not.toMatch(livePromise);
  });

  it('switches language from the status bar and remembers the choice', async () => {
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    expect(screen.getByRole('heading', { name: 'Prices' })).toBeDefined();

    act(() => {
      document.querySelector('tolemak-bar')?.dispatchEvent(
        new CustomEvent('tolemak-lang', { detail: { lang: 'pl' }, bubbles: true }),
      );
    });

    expect(screen.getByRole('heading', { name: 'Ceny' })).toBeDefined();
    expect(localStorage.getItem('lang')).toBe('pl');
    expect(document.documentElement.lang).toBe('pl');
  });

  it('renders and switches language when storage access throws', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    act(() => {
      document.querySelector('tolemak-bar')?.dispatchEvent(
        new CustomEvent('tolemak-lang', { detail: { lang: 'pl' }, bubbles: true }),
      );
    });

    expect(screen.getByRole('heading', { name: 'Ceny' })).toBeDefined();
  });

  it('takes over the theme toggle from the status bar', async () => {
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    const before = document.documentElement.getAttribute('data-theme');
    const event = new CustomEvent('tolemak-theme', {
      detail: { theme: before === 'dark' ? 'light' : 'dark' },
      bubbles: true,
      cancelable: true,
    });

    act(() => {
      document.querySelector('tolemak-bar')?.dispatchEvent(event);
    });

    expect(event.defaultPrevented).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).not.toBe(before);
  });

  it('shows the live state in the status bar', async () => {
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    const fields = Array.from(document.querySelectorAll('tolemak-field')).map((f) => `${f.getAttribute('label')} ${f.textContent}`);
    expect(fields).toContain('exchanges 1/3');
    expect(fields).toContain('pairs 1');
  });

  it('keeps showing prices when a later poll fails', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(client, 'getPrices').mockResolvedValueOnce(sample).mockRejectedValue(new Error('offline'));
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(document.querySelectorAll('.price-card')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toMatch(/Cannot reach the API/);
    expect(document.querySelector('tolemak-field[label="API"]')?.textContent).toBe('offline');
  });

  it.each([
    ['en', 'No prices are available now — showing the last known ones, retrying automatically.'],
    ['pl', 'Brak dostępnych cen w tej chwili — pokazuję ostatnie znane, ponawiam automatycznie.'],
  ])('reports missing prices, not a lost connection, after an empty answer in %s', async (lang, message) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    localStorage.setItem('lang', lang);
    vi.spyOn(client, 'getPrices').mockResolvedValueOnce(sample).mockResolvedValue([]);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(document.querySelectorAll('.price-card')).toHaveLength(1);
    expect(screen.getByRole('status').textContent).toBe(message);
    expect(document.querySelector('tolemak-field[label="API"]')).toBeNull();
  });

  it('triggers a manual refresh', async () => {
    const refreshPrices = vi.spyOn(client, 'refreshPrices').mockResolvedValue(sample);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: /refresh|odśwież/i }));

    await waitFor(() => expect(refreshPrices).toHaveBeenCalled());
  });
});
