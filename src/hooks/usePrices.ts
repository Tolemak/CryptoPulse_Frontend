import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, getPrices, refreshPrices } from '../api/client';
import type { AggregatedPrice } from '../types';

const POLL_INTERVAL_MS = 15_000;
const MANUAL_REFRESH_COOLDOWN_MS = 60_000;

export const NO_PRICES_ERROR = 'The API returned no prices.';

const newestUpdate = (prices: AggregatedPrice[]) =>
  prices.reduce<string | null>((newest, { updatedAt }) => {
    const time = Date.parse(updatedAt);
    return !Number.isNaN(time) && (newest === null || time > Date.parse(newest)) ? updatedAt : newest;
  }, null);

export function usePrices() {
  const [prices, setPrices] = useState<AggregatedPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mounted = useRef(false);
  const lastStarted = useRef(0);
  const lastFinished = useRef(0);
  const hasPrices = useRef(false);
  const refreshRunning = useRef(false);
  const hasError = useRef(false);

  const accept = useCallback((id: number, data: AggregatedPrice[]) => {
    if (id < lastFinished.current) return;
    lastFinished.current = id;
    if (data.length === 0 && hasPrices.current) {
      hasError.current = true;
      setError(NO_PRICES_ERROR);
      return;
    }
    hasPrices.current = data.length > 0;
    setPrices(data);
    hasError.current = false;
    setError(null);
    setLoading(false);
  }, []);
  const fail = useCallback((id: number, e: unknown, fallback: string) => {
    if (e instanceof ApiError && e.status === 503) {
      accept(id, []);
      return;
    }
    if (id < lastFinished.current) return;
    lastFinished.current = id;
    hasError.current = true;
    setError(e instanceof Error ? e.message : fallback);
  }, [accept]);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshBlocked, setRefreshBlocked] = useState(false);
  const [refreshCompleted, setRefreshCompleted] = useState(false);
  const [nextManualRefreshAt, setNextManualRefreshAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    if (refreshRunning.current) return;
    const id = ++lastStarted.current;
    try {
      const data = await getPrices();
      if (!mounted.current) return;
      if (hasError.current) setRefreshCompleted(false);
      accept(id, data);
    } catch (e) {
      if (mounted.current) fail(id, e, 'Failed to load prices.');
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, [accept, fail]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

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
  const cooledDown = now >= nextManualRefreshAt;
  const canManuallyRefresh = cooledDown && !refreshing;
  const manualRefreshCooldownSeconds = cooledDown ? 0 : Math.ceil((nextManualRefreshAt - now) / 1000);

  const refresh = useCallback(async () => {
    if (!mounted.current || !canManuallyRefresh || refreshRunning.current) return;

    const id = ++lastStarted.current;
    refreshRunning.current = true;
    setRefreshing(true);
    setRefreshBlocked(false);
    setRefreshCompleted(false);
    try {
      const data = await refreshPrices();
      if (!mounted.current) return;
      accept(id, data);
      setRefreshCompleted(true);
      setNextManualRefreshAt(Date.now() + MANUAL_REFRESH_COOLDOWN_MS);
    } catch (e) {
      if (!mounted.current) return;
      if (e instanceof ApiError && e.status === 429) {
        const retryAfterMs = (e.retryAfterSeconds ?? MANUAL_REFRESH_COOLDOWN_MS / 1000) * 1000;
        setNextManualRefreshAt(Date.now() + retryAfterMs);
        setRefreshBlocked(true);
      } else {
        fail(id, e, 'Refresh failed.');
        setRefreshCompleted(true);
      }
    } finally {
      refreshRunning.current = false;
      if (mounted.current) setRefreshing(false);
    }
  }, [accept, fail, canManuallyRefresh]);

  return {
    prices,
    pricesAt,
    now,
    loading,
    error,
    refresh,
    refreshing,
    refreshBlocked: refreshBlocked && !cooledDown,
    refreshCompleted,
    canManuallyRefresh,
    manualRefreshCooldownSeconds,
  };
}
