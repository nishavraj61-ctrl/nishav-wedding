import { describe, expect, it } from 'vitest';
import { bsToAd, daysInBsMonth } from './bsDate';
import { formatAdDate, formatTime, safeUrl, toDevanagari } from './format';

describe('BS dates', () => {
  it('converts the wedding date Baisakh 26 2084 to a plausible May 2027 date', () => {
    const ad = bsToAd(2084, 1, 26);
    expect(ad).toMatch(/^2027-0[45]-\d{2}$/);
    expect(ad >= '2027-05-01' && ad <= '2027-05-15').toBe(true);
  });
  it('returns empty for unset parts', () => {
    expect(bsToAd(0, 1, 1)).toBe('');
    expect(bsToAd(2084, 0, 1)).toBe('');
  });
  it('month lengths are 29-32', () => {
    for (let m = 1; m <= 12; m++) {
      const n = daysInBsMonth(2084, m);
      expect(n).toBeGreaterThanOrEqual(29);
      expect(n).toBeLessThanOrEqual(32);
    }
  });
});

describe('format helpers', () => {
  it('Devanagari digits', () => expect(toDevanagari('2084-05')).toBe('२०८४-०५'));
  it('formats time in both languages and rejects bad input', () => {
    expect(formatTime('09:15', 'en')).toBe('9:15 AM');
    expect(formatTime('00:05', 'en')).toBe('12:05 AM');
    expect(formatTime('13:30', 'en')).toBe('1:30 PM');
    expect(formatTime('09:15', 'ne')).toBe('बिहान ९:१५ बजे');
    expect(formatTime('9:5', 'en')).toBe('');
  });
  it('formats AD dates and rejects impossible ones', () => {
    expect(formatAdDate('2027-05-09', 'en')).toBe('Sunday, 9 May 2027');
    expect(formatAdDate('2027-05-09', 'ne')).toBe('आइतबार, ९ मे २०२७');
    expect(formatAdDate('2027-02-31', 'en')).toBe('');
    expect(formatAdDate('', 'en')).toBe('');
  });
  it('safeUrl allows only http(s)', () => {
    expect(safeUrl('https://maps.google.com/x')).toContain('https://maps.google.com');
    expect(safeUrl('javascript:alert(1)')).toBe('');
    expect(safeUrl('not a url')).toBe('');
  });
});
