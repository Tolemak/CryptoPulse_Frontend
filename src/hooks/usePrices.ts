import { useCallback, useEffect, useState } from 'react';
import { ApiError, getPrices, refreshPrices } from '../api/client';
import type { AggregatedPrice } from '../types';

const POLL_INTERVAL_MS = 15_000;
const MANUAL_REFRESH_COOLDOWN_MS = 60_000;

const newestUpdate = (prices: AggregatedPrice[]) =>
  prices.reduce<string | null>((newest, { updatedAt }) => {
    const time = Date.parse(updatedAt);
    return !Number.isNaN(time) && (newest === null || time > Date.parse(newest)) ? updatedAt : newest;
  }, null);

export function usePrices() {
  const [prices, setPrices] = useState<AggregatedPrice[]>([]);
  const [loadedAt, setLoadedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const accept = useCallback((data: AggregatedPrice[]) => {
    setPrices(data);
    setLoadedAt(new Date().toISOString());
    setError(null);
  }, []);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshBlocked, setRefreshBlocked] = useState(false);
  const [nextManualRefreshAt, setNextManualRefreshAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      accept(await getPrices());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load prices.');
    } finally {
      setLoading(false);
    }
  }, [accept]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    load();
    const interval = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [load]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const pricesAt = newestUpdate(prices);
  const canManuallyRefresh = now >= nextManualRefreshAt && !refreshing;
  const manualRefreshCooldownSeconds = now >= nextManualRefreshAt ? 0 : Math.ceil((nextManualRefreshAt - now) / 1000);

  const refresh = useCallback(async () => {
    if (Date.now() < nextManualRefreshAt || refreshing) return;

    setRefreshing(true);
    setRefreshBlocked(false);
    try {
      accept(await refreshPrices());
      setNextManualRefreshAt(Date.now() + MANUAL_REFRESH_COOLDOWN_MS);
    } catch (e) {
      if (e instanceof ApiError && e.status === 429) {
        const retryAfterMs = (e.retryAfterSeconds ?? MANUAL_REFRESH_COOLDOWN_MS / 1000) * 1000;
        setNextManualRefreshAt(Date.now() + retryAfterMs);
        setRefreshBlocked(true);
      } else {
        setError(e instanceof Error ? e.message : 'Refresh failed.');
      }
    } finally {
      setRefreshing(false);
    }
  }, [accept, nextManualRefreshAt, refreshing]);

  return {
    prices,
    loadedAt,
    pricesAt,
    loading,
    error,
    refresh,
    refreshing,
    refreshBlocked,
    canManuallyRefresh,
    manualRefreshCooldownSeconds,
  };
}
