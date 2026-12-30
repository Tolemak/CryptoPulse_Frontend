import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, getPrices, refreshPrices } from './client';

function mockFetch(response: Partial<Response> & { json: () => Promise<unknown> }) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    headers: new Headers(),
    ...response,
  });
  vi.stubGlobal('fetch', fetchMock);

  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const VALID_PRICE = {
  pair: 'BTC_USD',
  median: 65000,
  breakdown: [],
  updatedAt: '2026-01-01T00:00:00Z',
  athPrice: 73000,
  athDate: '2024-03-14T00:00:00Z',
  pctFromAth: -10.96,
  marketCap: 1_280_000_000_000,
};

describe('getPrices', () => {
  it('returns the decoded payload', async () => {
    mockFetch({ json: () => Promise.resolve([VALID_PRICE]) });

    await expect(getPrices()).resolves.toEqual([VALID_PRICE]);
  });

  it('rejects a payload that does not look like AggregatedPrice[]', async () => {
    mockFetch({ json: () => Promise.resolve([{ pair: 'BTC_USD' }]) });

    await expect(getPrices()).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Received malformed price data from the API.',
    });
  });

  it('rejects a non-array payload', async () => {
    mockFetch({ json: () => Promise.resolve({ not: 'an array' }) });

    await expect(getPrices()).rejects.toMatchObject({ name: 'ApiError' });
  });

  it('drops only the wrong entries of a breakdown', async () => {
    const good = { exchange: 'kraken', pair: 'BTC_USD', price: 65000, fetchedAt: '2026-01-01T00:00:00Z' };
    const breakdown = [null, 'kraken', { ...good, exchange: 7 }, { ...good, price: '65000' }, { ...good, price: Infinity }, good];
    mockFetch({ json: () => Promise.resolve([{ ...VALID_PRICE, breakdown }, VALID_PRICE]) });

    await expect(getPrices()).resolves.toEqual([{ ...VALID_PRICE, breakdown: [good] }, VALID_PRICE]);
  });

  it('requests the prices endpoint with GET', async () => {
    const fetchMock = mockFetch({ json: () => Promise.resolve([]) });

    await getPrices();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/api/prices');
    expect(init.method).toBe('GET');
  });

  it('sends no Content-Type, so the cross-origin request needs no preflight', async () => {
    const fetchMock = mockFetch({ json: () => Promise.resolve([]) });

    await getPrices();

    expect(fetchMock.mock.calls[0][1].headers).toBeUndefined();
  });

  it('raises an ApiError carrying the server message', async () => {
    mockFetch({
      ok: false,
      status: 503,
      headers: new Headers(),
      json: () => Promise.resolve({ error: 'Upstream is down' }),
    });

    await expect(getPrices()).rejects.toMatchObject({
      name: 'ApiError',
      status: 503,
      message: 'Upstream is down',
    });
  });

  it('falls back to a generic message when the body is not JSON', async () => {
    mockFetch({
      ok: false,
      status: 500,
      headers: new Headers(),
      json: () => Promise.reject(new Error('not json')),
    });

    await expect(getPrices()).rejects.toThrow('Request failed with status 500');
  });
});

describe('time limit', () => {
  it('ends a request without an answer, a refresh later than a load', async () => {
    const limits = new Map<number, AbortController>();
    vi.spyOn(AbortSignal, 'timeout').mockImplementation((ms) => {
      const controller = new AbortController();
      limits.set(ms, controller);
      return controller.signal;
    });
    vi.stubGlobal('fetch', (_url: string, { signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason))),
    );

    const load = getPrices();
    const refresh = refreshPrices();
    const [loadLimit, refreshLimit] = [...limits.keys()];
    expect(refreshLimit).toBeGreaterThan(loadLimit);
    for (const controller of limits.values()) controller.abort(new Error('timed out'));

    await expect(load).rejects.toThrow('timed out');
    await expect(refresh).rejects.toThrow('timed out');
  });
});

describe('refreshPrices', () => {
  it('uses POST', async () => {
    const fetchMock = mockFetch({ json: () => Promise.resolve([]) });

    await refreshPrices();

    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('exposes Retry-After from a 429 so the caller can back off', async () => {
    mockFetch({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': '42' }),
      json: () => Promise.resolve({ error: 'Too many requests' }),
    });

    const error = await refreshPrices().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).retryAfterSeconds).toBe(42);
  });

  it('leaves the wait to the caller when Retry-After is not a number of seconds', async () => {
    mockFetch({
      ok: false,
      status: 429,
      headers: new Headers({ 'Retry-After': 'Wed, 30 Dec 2026 12:00:00 GMT' }),
      json: () => Promise.resolve({ error: 'Too many requests' }),
    });

    const error = await refreshPrices().catch((e: unknown) => e);

    expect((error as ApiError).retryAfterSeconds).toBeUndefined();
  });
});
