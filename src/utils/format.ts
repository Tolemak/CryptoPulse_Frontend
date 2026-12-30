const priceDigits = (value: number) => {
  const abs = Math.abs(value);
  const maximumFractionDigits = abs > 0 && abs < 100 ? Math.min(20, 4 - Math.floor(Math.log10(abs))) : 2;
  return { minimumFractionDigits: 2, maximumFractionDigits };
};

export const formatPrice = (value: number, locale: string) =>
  value.toLocaleString(locale, { style: 'currency', currency: 'USD', ...priceDigits(value) });

export const formatAmount = (value: number, locale: string) => value.toLocaleString(locale, priceDigits(value));

export const formatTime = (iso: string, locale: string) => new Date(iso).toLocaleTimeString(locale);

export const formatDateTime = (iso: string, locale: string) => new Date(iso).toLocaleString(locale);

export const formatDate = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale);

export const formatAge = (ms: number) => {
  const minutes = Math.floor(ms / 60_000);
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest > 0 ? ` ${rest} min` : ''}`;
};

export const formatPct = (value: number, locale: string) =>
  `${value.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

export const formatChange = (value: number, locale: string) => `${value > 0 ? '+' : ''}${formatPct(value, locale)}`;
