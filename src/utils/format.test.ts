import { describe, expect, it } from 'vitest';
import { formatAmount, formatChange, formatDate, formatDateTime, formatPct, formatPrice, formatTime } from './format';

const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatPrice', () => {
  it('keeps two decimals at and above 100 dollars', () => {
    expect(formatPrice(77362.5, 'en-US')).toBe('$77,362.50');
    expect(formatPrice(100, 'en-US')).toBe('$100.00');
    expect(formatPrice(123.4567, 'en-US')).toBe('$123.46');
  });

  it('keeps at least two decimals and up to five significant digits below 100 dollars', () => {
    expect(formatPrice(99.98765, 'en-US')).toBe('$99.988');
    expect(formatPrice(1, 'en-US')).toBe('$1.00');
    expect(formatPrice(1.84684, 'en-US')).toBe('$1.8468');
    expect(formatPrice(0.21, 'en-US')).toBe('$0.21');
    expect(formatPrice(0.0841237, 'en-US')).toBe('$0.084124');
    expect(formatPrice(0.0000051, 'en-US')).toBe('$0.0000051');
  });

  it('formats zero as plain currency', () => {
    expect(formatPrice(0, 'en-US')).toBe('$0.00');
  });
});

describe('formatAmount', () => {
  it('tells apart exchange prices that differ in the third decimal', () => {
    expect(formatAmount(1.8468, 'en-US')).not.toBe(formatAmount(1.85, 'en-US'));
  });
});

describe('formatChange', () => {
  it('marks gains with an explicit plus', () => {
    expect(formatChange(12.3, 'en-US')).toBe('+12.30%');
  });

  it('leaves the minus sign on losses', () => {
    expect(formatChange(-38.64, 'en-US')).toBe('-38.64%');
  });

  it('treats zero as neither gain nor loss', () => {
    expect(formatChange(0, 'en-US')).toBe('0.00%');
  });
});

describe('page language', () => {
  const noon = '2026-03-05T12:00:00';

  it('formats numbers and dates in Polish', () => {
    expect(plain(formatPrice(77362.5, 'pl-PL'))).toBe('77 362,50 USD');
    expect(plain(formatAmount(77362.5, 'pl-PL'))).toBe('77 362,50');
    expect(formatPct(0.5, 'pl-PL')).toBe('0,50%');
    expect(formatChange(12.3, 'pl-PL')).toBe('+12,30%');
    expect(formatDate(noon, 'pl-PL')).toBe('5.03.2026');
    expect(formatTime(noon, 'pl-PL')).toBe('12:00:00');
    expect(formatDateTime(noon, 'pl-PL')).toBe('5.03.2026, 12:00:00');
  });

  it('formats dates in American English', () => {
    expect(formatDate(noon, 'en-US')).toBe('3/5/2026');
    expect(plain(formatTime(noon, 'en-US'))).toBe('12:00:00 PM');
    expect(plain(formatDateTime(noon, 'en-US'))).toBe('3/5/2026, 12:00:00 PM');
  });
});
