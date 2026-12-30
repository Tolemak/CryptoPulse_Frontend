import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PriceTicker } from './PriceTicker';
import type { AggregatedPrice, Pair } from '../types';

const PAIRS: Pair[] = [
  'BTC_USD', 'ETH_USD', 'XRP_USD', 'SOL_USD', 'ADA_USD', 'NEAR_USD',
  'SUI_USD', 'BNB_USD', 'DOGE_USD', 'TRX_USD', 'DOT_USD', 'LINK_USD',
];

const PRICES_AT = '2026-01-01T12:34:56+00:00';
const NOW = Date.parse('2026-01-01T12:35:00+00:00');
const minutesAgo = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();

function priceFor(pair: Pair, overrides: Partial<AggregatedPrice> = {}): AggregatedPrice {
  return {
    pair,
    median: 100,
    breakdown: [{ exchange: 'binance', pair, price: 100, fetchedAt: '2026-01-01T00:00:00+00:00' }],
    updatedAt: '2026-01-01T00:00:00+00:00',
    athPrice: 200,
    athDate: '2025-01-01T00:00:00+00:00',
    pctFromAth: -50,
    marketCap: 1000,
    ...overrides,
  };
}

afterEach(cleanup);

describe('PriceTicker', () => {
  it('shows the error message when there is nothing to fall back on', () => {
    render(<PriceTicker prices={[]} now={NOW} pricesAt={null} loading={false} error="boom" />);

    expect(screen.getByText(/boom/)).toBeDefined();
    expect(document.querySelectorAll('.price-card')).toHaveLength(0);
  });

  it('keeps the last good prices on screen when a later fetch fails', () => {
    render(<PriceTicker prices={[priceFor('BTC_USD')]} now={NOW} pricesAt={PRICES_AT} loading={false} error="boom" />);

    expect(document.querySelectorAll('.price-card')).toHaveLength(1);
    expect(document.querySelector('.price-grid-stale')).not.toBeNull();
    expect(document.querySelector('.status-stale')?.textContent).toContain(new Date(PRICES_AT).toLocaleString('en-US'));
    expect(screen.queryByText(/boom/)).toBeNull();
  });

  it('still marks the data stale when the load time is unknown', () => {
    render(<PriceTicker prices={[priceFor('BTC_USD')]} now={NOW} pricesAt={null} loading={false} error="boom" />);

    expect(document.querySelector('.status-stale')?.textContent).toMatch(/out of date/);
  });

  it('shows no stale notice while fetches succeed', () => {
    render(<PriceTicker prices={[priceFor('BTC_USD')]} now={NOW} pricesAt={PRICES_AT} loading={false} error={null} />);

    expect(document.querySelector('.status-stale')).toBeNull();
    expect(document.querySelector('.price-grid-stale')).toBeNull();
  });

  it('shows a loading state', () => {
    render(<PriceTicker prices={[]} now={NOW} pricesAt={null} loading={true} error={null} />);

    expect(screen.getByText('Loading prices…')).toBeDefined();
    expect(document.querySelectorAll('.price-card')).toHaveLength(0);
  });

  it('shows an empty state when there is no data', () => {
    render(<PriceTicker prices={[]} now={NOW} pricesAt={null} loading={false} error={null} />);

    expect(screen.getByText(/No price data yet/)).toBeDefined();
    expect(screen.queryByText('Loading prices…')).toBeNull();
    expect(document.querySelectorAll('.price-card')).toHaveLength(0);
  });

  it('renders every pair when there are ten or fewer', () => {
    render(<PriceTicker prices={PAIRS.slice(0, 10).map((p) => priceFor(p))} now={NOW} pricesAt={PRICES_AT} loading={false} error={null} />);

    expect(document.querySelectorAll('.price-card')).toHaveLength(10);
    expect(document.querySelector('.show-more-btn')).toBeNull();
  });

  it('collapses to ten and expands the rest on demand', () => {
    render(<PriceTicker prices={PAIRS.map((p) => priceFor(p))} now={NOW} pricesAt={PRICES_AT} loading={false} error={null} />);

    expect(document.querySelectorAll('.price-card')).toHaveLength(10);

    const toggle = document.querySelector('.show-more-btn');
    expect(toggle).not.toBeNull();
    expect(toggle?.textContent).toContain('2');

    fireEvent.click(toggle as Element);
    expect(document.querySelectorAll('.price-card')).toHaveLength(12);

    fireEvent.click(document.querySelector('.show-more-btn') as Element);
    expect(document.querySelectorAll('.price-card')).toHaveLength(10);
  });

  it('marks only the rows whose price is older than 65 minutes or has no valid time', () => {
    const prices = [
      priceFor('BTC_USD', { updatedAt: minutesAgo(65) }),
      priceFor('ETH_USD', { updatedAt: minutesAgo(66) }),
      priceFor('SOL_USD', { updatedAt: minutesAgo(360) }),
      priceFor('ADA_USD', { updatedAt: 'broken' }),
    ];
    render(<PriceTicker prices={prices} now={NOW} pricesAt={PRICES_AT} loading={false} error={null} />);

    const names = screen.getAllByRole('rowheader').map((header) => header.textContent);
    expect(names).toEqual(['BTC', 'ETH 1 h 6 min old', 'SOL 6 h old', 'ADA age unknown']);
    expect(document.body.innerHTML).not.toMatch(/Invalid Date|NaN/);
  });

  it('marks a drop from the all-time high as a loss', () => {
    render(<PriceTicker prices={[priceFor('BTC_USD')]} now={NOW} pricesAt={PRICES_AT} loading={false} error={null} />);

    expect(document.querySelector('.pct-down')).not.toBeNull();
    expect(document.querySelector('.pct-up')).toBeNull();
  });

  it('says so when there is no all-time-high data', () => {
    render(
      <PriceTicker
        prices={[priceFor('BTC_USD', { athPrice: null, athDate: null, pctFromAth: null })]}
        now={NOW}
        pricesAt={PRICES_AT}
        loading={false}
        error={null}
      />,
    );

    expect(document.querySelector('.pct-down')).toBeNull();
    expect(document.querySelector('.price-ath')?.textContent).toBe('—');
  });
});
