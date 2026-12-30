import { NO_PRICES_ERROR } from '../hooks/usePrices';
import type { Translation } from '../i18n';
import { formatDateTime } from './format';

export function errorNotice(t: Translation, error: string | null, hasPrices: boolean, pricesAt: string | null): string | null {
  if (error === null) return null;
  if (!hasPrices) return t.prices.error.replace('{error}', error);
  if (error === NO_PRICES_ERROR) return t.prices.unavailable;
  return pricesAt ? t.prices.stale.replace('{time}', formatDateTime(pricesAt, t.locale)) : t.prices.staleUnknown;
}
