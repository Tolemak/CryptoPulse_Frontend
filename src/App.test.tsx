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

  it.each([
    ['en', /No price data yet/],
    ['pl', /Brak jeszcze danych/],
  ])('shows a 503 on the first visit as missing prices in %s', async (lang, message) => {
    localStorage.setItem('lang', lang);
    vi.spyOn(client, 'getPrices').mockRejectedValue(new client.ApiError('No fresh prices', 503));
    render(<App />);

    expect(await screen.findByText(message)).toBeDefined();
    expect(document.body.textContent).not.toContain('No fresh prices');
    expect(document.querySelector('tolemak-field[label="API"]')).toBeNull();
  });

  it('formats the whole page in the chosen language and follows a switch', async () => {
    const [quote] = sample[0].breakdown;
    vi.spyOn(client, 'getPrices').mockResolvedValue([
      { ...sample[0], breakdown: [quote, { ...quote, exchange: 'kraken', price: 77400 }] },
    ]);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    const plain = (text?: string | null) => text?.replace(/\s/g, ' ');
    const texts = () =>
      ['.median', '.spread', '.price-ath', 'tolemak-field[label="refreshed"], tolemak-field[label="odświeżono"]'].map(
        (selector) => plain(document.querySelector(selector)?.textContent),
      );
    const updated = (locale: string) => plain(new Date(sample[0].updatedAt).toLocaleString(locale));
    expect(texts()).toEqual(['77,362.50', '0.05%', '-38.64%', updated('en-US')]);

    act(() => {
      document.querySelector('tolemak-bar')?.dispatchEvent(
        new CustomEvent('tolemak-lang', { detail: { lang: 'pl' }, bubbles: true }),
      );
    });

    expect(texts()).toEqual(['77 362,50', '0,05%', '-38,64%', updated('pl-PL')]);
  });

  it('flashes the dot only when new prices came', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const getPrices = vi.spyOn(client, 'getPrices').mockResolvedValue(sample);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    const dot = document.querySelector('.pulse');

    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(getPrices).toHaveBeenCalledTimes(2);
    expect(document.querySelector('.pulse')).toBe(dot);

    getPrices.mockResolvedValue([{ ...sample[0], updatedAt: new Date(Date.now() + 1_000).toISOString() }]);
    await act(() => vi.advanceTimersByTimeAsync(15_000));
    expect(document.querySelector('.pulse')).not.toBe(dot);
  });

  it('shows a connection error after a request ran out of time, then goes on', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(client, 'getPrices').mockRejectedValueOnce(new DOMException('timed out', 'TimeoutError')).mockResolvedValue(sample);
    render(<App />);
    await waitFor(() => expect(document.querySelector('.status-error')?.textContent).toMatch(/Could not reach the API/));

    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(document.querySelectorAll('.price-card')).toHaveLength(1);
    expect(document.querySelector('.status-error')).toBeNull();
  });

  it.each([
    ['success', () => Promise.resolve(sample), /^Prices refreshed\.$/],
    ['a rate limit', () => Promise.reject(new client.ApiError('slow down', 429, 30)), /already requested recently/],
    ['an error', () => Promise.reject(new Error('offline')), /Cannot reach the API/],
    ['missing prices', () => Promise.reject(new client.ApiError('No fresh prices', 503)), /No prices are available now/],
  ])('keeps the focus on the refresh button and announces %s', async (_outcome, answer, message) => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let finish = () => {};
    const refreshPrices = vi.spyOn(client, 'refreshPrices').mockImplementation(async () => {
      await new Promise<void>((resolve) => {
        finish = resolve;
      });
      return answer();
    });
    render(<App />);
    const status = screen.getByRole('status');
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    expect(status.textContent).toBe('');
    const button = screen.getByRole('button', { name: 'Refresh' });
    button.focus();

    fireEvent.click(button);
    fireEvent.click(button);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(document.activeElement).toBe(button);
    expect(status.textContent).toBe('');
    await act(async () => finish());

    expect(refreshPrices).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole('status')).toEqual([status]);
    expect(status.textContent).toMatch(message);
    const announced = status.textContent;
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(status.textContent).toBe(announced);
  });

  it('does not call a failed refresh a success when the next load brings prices', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(client, 'refreshPrices').mockRejectedValue(new Error('offline'));
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    const status = screen.getByRole('status');

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(status.textContent).toMatch(/Cannot reach the API/));
    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(status.textContent).toBe('');
  });

  it('announces a lost connection also while a refresh is blocked', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.spyOn(client, 'refreshPrices').mockRejectedValue(new client.ApiError('slow down', 429, 60));
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    const status = screen.getByRole('status');

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(status.textContent).toMatch(/already requested recently/));
    vi.spyOn(client, 'getPrices').mockRejectedValue(new Error('offline'));
    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(status.textContent).toMatch(/Cannot reach the API/);
  });

  it('ignores a click on the refresh button during the cooldown', async () => {
    const refreshPrices = vi.spyOn(client, 'refreshPrices').mockResolvedValue(sample);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));
    const button = screen.getByRole('button', { name: 'Refresh' });

    fireEvent.click(button);
    await waitFor(() => expect(button.textContent).toMatch(/Refresh \(\d+s\)/));
    fireEvent.click(button);

    expect(refreshPrices).toHaveBeenCalledTimes(1);
  });

  it('triggers a manual refresh', async () => {
    const refreshPrices = vi.spyOn(client, 'refreshPrices').mockResolvedValue(sample);
    render(<App />);
    await waitFor(() => expect(document.querySelectorAll('.price-card')).toHaveLength(1));

    fireEvent.click(screen.getByRole('button', { name: /refresh|odśwież/i }));

    await waitFor(() => expect(refreshPrices).toHaveBeenCalled());
  });
});
