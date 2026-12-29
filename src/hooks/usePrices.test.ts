import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePrices } from './usePrices';
import { ApiError } from '../api/client';
import * as client from '../api/client';
import type { AggregatedPrice } from '../types';

const setterCalls = vi.hoisted(() => vi.fn());

vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return {
    ...react,
    useState: <T>(initial: T | (() => T)) => {
      const [value, setValue] = react.useState(initial);
      const setAndRecord = react.useCallback((next: T) => {
        setterCalls();
        setValue(next);
      }, []);
      return [value, setAndRecord];
    },
  };
});

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
};

const sample: AggregatedPrice[] = [
  {
    pair: 'BTC_USD',
    median: 100,
    breakdown: [],
    updatedAt: '2026-01-01T00:00:00+00:00',
    athPrice: null,
    athDate: null,
    pctFromAth: null,
    marketCap: null,
  },
];

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('usePrices', () => {
  it('loads prices on mount and stops loading', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue(sample);

    const { result } = renderHook(() => usePrices());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.prices).toEqual(sample);
    expect(result.current.error).toBeNull();
  });

  it('surfaces a load failure as an error message', async () => {
    vi.spyOn(client, 'getPrices').mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => usePrices());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('network down');
  });

  it('remembers when the prices were last loaded', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue(sample);

    const { result } = renderHook(() => usePrices());

    await waitFor(() => expect(result.current.loadedAt).not.toBeNull());
    expect(Date.now() - Date.parse(result.current.loadedAt as string)).toBeLessThan(5_000);
  });

  it('reports when the backend last fetched a price, not when the page asked', async () => {
    const updatedAt = '2026-01-01T01:00:00+00:00';
    vi.spyOn(client, 'getPrices').mockResolvedValue([{ ...sample[0], pair: 'SOL_USD', updatedAt: 'broken' }, sample[0], { ...sample[0], pair: 'ETH_USD', updatedAt }, sample[0]]);

    const { result } = renderHook(() => usePrices());

    await waitFor(() => expect(result.current.pricesAt).toBe(updatedAt));
  });

  it('keeps the last good prices when a later poll fails', async () => {
    const getPrices = vi.spyOn(client, 'getPrices').mockResolvedValueOnce(sample).mockRejectedValue(new Error('network down'));

    const { result } = renderHook(() => usePrices());
    await waitFor(() => expect(result.current.prices).toEqual(sample));
    const loadedAt = result.current.loadedAt;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(getPrices.mock.calls.length).toBeGreaterThan(1);
    expect(result.current.error).toBe('network down');
    expect(result.current.prices).toEqual(sample);
    expect(result.current.loadedAt).toBe(loadedAt);
  });

  describe.each([
    ['an empty list', () => Response.json([]), 'The API returned no prices.'],
    ['503', () => Response.json({ error: 'No fresh prices' }, { status: 503 }), 'No fresh prices'],
  ])('when the API answers %s after prices were shown', (_answer, answer, message) => {
    const loadThenAnswer = async () => {
      const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json(sample)).mockImplementation(async () => answer());
      const { result } = renderHook(() => usePrices());
      await waitFor(() => expect(result.current.prices).toEqual(sample));
      return { result, fetchMock, loadedAt: result.current.loadedAt };
    };

    it('keeps them and reports an error on a poll, then recovers', async () => {
      const { result, fetchMock, loadedAt } = await loadThenAnswer();

      await act(() => vi.advanceTimersByTimeAsync(15_000));

      expect(result.current.prices).toEqual(sample);
      expect(result.current.error).toBe(message);
      expect(result.current.loadedAt).toBe(loadedAt);

      const newer = [{ ...sample[0], median: 250 }];
      fetchMock.mockImplementation(async () => Response.json(newer));
      await act(() => vi.advanceTimersByTimeAsync(15_000));

      expect(result.current.prices).toEqual(newer);
      expect(result.current.error).toBeNull();
    });

    it('keeps them and reports an error on a manual refresh', async () => {
      const { result } = await loadThenAnswer();

      await act(() => result.current.refresh());

      expect(result.current.prices).toEqual(sample);
      expect(result.current.error).toBe(message);
    });
  });

  it('treats an empty list on the first load as no data, not an error', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue([]);

    const { result } = renderHook(() => usePrices());
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(() => vi.advanceTimersByTimeAsync(15_000));

    expect(result.current.prices).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it('clears the error once a poll succeeds again', async () => {
    vi.spyOn(client, 'getPrices').mockRejectedValueOnce(new Error('network down')).mockResolvedValue(sample);

    const { result } = renderHook(() => usePrices());
    await waitFor(() => expect(result.current.error).toBe('network down'));

    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(result.current.error).toBeNull();
    expect(result.current.prices).toEqual(sample);
  });

  it('polls again on the interval', async () => {
    const getPrices = vi.spyOn(client, 'getPrices').mockResolvedValue(sample);

    renderHook(() => usePrices());

    await waitFor(() => expect(getPrices).toHaveBeenCalledTimes(1));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });

    expect(getPrices.mock.calls.length).toBeGreaterThan(1);
  });

  it('stops polling once unmounted', async () => {
    const getPrices = vi.spyOn(client, 'getPrices').mockResolvedValue(sample);

    const { unmount } = renderHook(() => usePrices());
    await waitFor(() => expect(getPrices).toHaveBeenCalledTimes(1));

    unmount();
    const callsAtUnmount = getPrices.mock.calls.length;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });

    expect(getPrices.mock.calls.length).toBe(callsAtUnmount);
  });

  it('replaces the prices after a manual refresh and starts a cooldown', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue([]);
    const refreshed = [{ ...sample[0], median: 250 }];
    vi.spyOn(client, 'refreshPrices').mockResolvedValue(refreshed);

    const { result } = renderHook(() => usePrices());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.prices).toEqual(refreshed);
    expect(result.current.canManuallyRefresh).toBe(false);
    expect(result.current.manualRefreshCooldownSeconds).toBeGreaterThan(0);
  });

  it('honours Retry-After when the server rejects a refresh', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue([]);
    vi.spyOn(client, 'refreshPrices').mockRejectedValue(new ApiError('slow down', 429, 30));

    const { result } = renderHook(() => usePrices());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.refreshBlocked).toBe(true);
    expect(result.current.manualRefreshCooldownSeconds).toBeGreaterThanOrEqual(29);
    expect(result.current.manualRefreshCooldownSeconds).toBeLessThanOrEqual(31);
  });

  it('reports a non-429 refresh failure as an error', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue([]);
    vi.spyOn(client, 'refreshPrices').mockRejectedValue(new Error('refresh exploded'));

    const { result } = renderHook(() => usePrices());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.refresh();
    });

    expect(result.current.error).toBe('refresh exploded');
    expect(result.current.refreshBlocked).toBe(false);
  });

  it('unblocks by itself once the rate limit has passed', async () => {
    vi.spyOn(client, 'getPrices').mockResolvedValue([]);
    vi.spyOn(client, 'refreshPrices').mockRejectedValue(new ApiError('slow down', 429, 30));
    const { result } = renderHook(() => usePrices());

    await act(() => result.current.refresh());
    await act(() => vi.advanceTimersByTimeAsync(28_000));
    expect(result.current.refreshBlocked).toBe(true);
    expect(result.current.canManuallyRefresh).toBe(false);

    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(result.current.refreshBlocked).toBe(false);
    expect(result.current.canManuallyRefresh).toBe(true);
    expect(result.current.manualRefreshCooldownSeconds).toBe(0);
  });

  describe('with responses out of order', () => {
    const fresher = [{ ...sample[0], median: 250 }];

    const startLoadThenRefresh = () => {
      const load = deferred<AggregatedPrice[]>();
      const manual = deferred<AggregatedPrice[]>();
      vi.spyOn(client, 'getPrices').mockReturnValue(load.promise);
      vi.spyOn(client, 'refreshPrices').mockReturnValue(manual.promise);
      const hook = renderHook(() => usePrices());
      act(() => {
        void hook.result.current.refresh();
      });
      return { ...hook, load, manual };
    };

    const startTwoLoads = async () => {
      const first = deferred<AggregatedPrice[]>();
      const second = deferred<AggregatedPrice[]>();
      const getPrices = vi.spyOn(client, 'getPrices').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      const hook = renderHook(() => usePrices());
      await act(() => vi.advanceTimersByTimeAsync(15_000));
      expect(getPrices).toHaveBeenCalledTimes(2);
      return { ...hook, first, second };
    };

    it('keeps refreshed prices when an earlier load answers late', async () => {
      const { result, load, manual } = startLoadThenRefresh();

      await act(async () => manual.resolve(fresher));
      const loadedAt = result.current.loadedAt;
      expect(result.current.loading).toBe(false);
      await act(() => vi.advanceTimersByTimeAsync(1_000));
      await act(async () => load.resolve(sample));

      expect(result.current.prices).toEqual(fresher);
      expect(result.current.loadedAt).toBe(loadedAt);
      expect(result.current.loading).toBe(false);
    });

    it('ignores the late error of a load started before a successful refresh', async () => {
      const { result, load, manual } = startLoadThenRefresh();

      await act(async () => manual.resolve(fresher));
      await act(async () => load.reject(new Error('network down')));

      expect(result.current.error).toBeNull();
      expect(result.current.prices).toEqual(fresher);
      expect(result.current.loading).toBe(false);
    });

    it('keeps the second load of StrictMode when the first one answers late', async () => {
      const first = deferred<AggregatedPrice[]>();
      const second = deferred<AggregatedPrice[]>();
      vi.spyOn(client, 'getPrices').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
      const { result } = renderHook(() => usePrices(), { reactStrictMode: true });

      await act(async () => second.resolve(fresher));
      await act(async () => first.reject(new Error('network down')));

      expect(result.current.prices).toEqual(fresher);
      expect(result.current.error).toBeNull();
      expect(result.current.loading).toBe(false);
    });

    it('ignores an earlier load that succeeds after a later refresh failed', async () => {
      const { result, load, manual } = startLoadThenRefresh();

      await act(async () => manual.reject(new Error('refresh exploded')));
      await act(async () => load.resolve(sample));

      expect(result.current.prices).toEqual([]);
      expect(result.current.error).toBe('refresh exploded');
      expect(result.current.loading).toBe(false);
    });

    it('accepts an earlier load after a later refresh was rate limited', async () => {
      const { result, load, manual } = startLoadThenRefresh();

      await act(async () => manual.reject(new ApiError('slow down', 429, 30)));
      await act(async () => load.resolve(sample));

      expect(result.current.prices).toEqual(sample);
      expect(result.current.error).toBeNull();
    });

    it.each([
      ['answers late', null],
      ['fails late', new Error('network down')],
    ])('keeps the warning of a newer empty refresh when an older load %s', async (_outcome, failure) => {
      const load = deferred<AggregatedPrice[]>();
      vi.spyOn(client, 'getPrices').mockResolvedValueOnce(sample).mockReturnValueOnce(load.promise);
      vi.spyOn(client, 'refreshPrices').mockResolvedValue([]);
      const { result } = renderHook(() => usePrices());
      await act(() => vi.advanceTimersByTimeAsync(15_000));
      const loadedAt = result.current.loadedAt;

      await act(() => result.current.refresh());
      expect(result.current.error).toBe('The API returned no prices.');
      await act(async () => (failure ? load.reject(failure) : load.resolve(fresher)));

      expect(result.current.error).toBe('The API returned no prices.');
      expect(result.current.prices).toEqual(sample);
      expect(result.current.loadedAt).toBe(loadedAt);
    });

    it('keeps the newer of two overlapping loads', async () => {
      const { result, first, second } = await startTwoLoads();

      await act(async () => second.resolve(fresher));
      await act(async () => first.resolve(sample));

      expect(result.current.prices).toEqual(fresher);
    });

    it('ignores the late error of the older of two overlapping loads', async () => {
      const { result, first, second } = await startTwoLoads();

      await act(async () => second.resolve(fresher));
      await act(async () => first.reject(new Error('network down')));

      expect(result.current.error).toBeNull();
      expect(result.current.prices).toEqual(fresher);
    });

    it('ignores the older of two overlapping loads when the newer one failed', async () => {
      const { result, first, second } = await startTwoLoads();

      await act(async () => second.reject(new Error('network down')));
      await act(async () => first.resolve(sample));

      expect(result.current.prices).toEqual([]);
      expect(result.current.error).toBe('network down');
    });

    it.each([
      ['answer', null],
      ['fail', new Error('refresh exploded')],
    ])('keeps the result of a later load when an earlier refresh ends after it (%s)', async (_outcome, failure) => {
      const load = deferred<AggregatedPrice[]>();
      const manual = deferred<AggregatedPrice[]>();
      vi.spyOn(client, 'getPrices').mockResolvedValueOnce([]).mockReturnValueOnce(load.promise);
      vi.spyOn(client, 'refreshPrices').mockReturnValue(manual.promise);
      const { result } = renderHook(() => usePrices());
      act(() => {
        void result.current.refresh();
      });
      await act(() => vi.advanceTimersByTimeAsync(15_000));

      await act(async () => load.resolve(fresher));
      expect(result.current.refreshing).toBe(true);
      await act(async () => (failure ? manual.reject(failure) : manual.resolve(sample)));

      expect(result.current.prices).toEqual(fresher);
      expect(result.current.error).toBeNull();
      expect(result.current.refreshing).toBe(false);
    });

    it.each([
      ['succeed', null],
      ['fail', new Error('network down')],
      ['are rate limited', new ApiError('slow down', 429, 30)],
    ])('sets no state when requests %s after unmount', async (_outcome, failure) => {
      const { result, unmount, load, manual } = startLoadThenRefresh();
      unmount();
      setterCalls.mockClear();

      await act(async () => {
        if (failure) {
          load.reject(failure);
          manual.reject(failure);
        } else {
          load.resolve(sample);
          manual.resolve(fresher);
        }
      });
      await act(() => result.current.refresh());

      expect(setterCalls).not.toHaveBeenCalled();
    });
  });
});
