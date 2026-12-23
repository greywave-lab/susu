import { describe, expect, it } from 'vitest';
import {
  formatAmount,
  formatCadence,
  formatDate,
  formatDuration,
  formatTimeUntil,
  multiplyAmount,
  parseAmount,
  sumAmounts,
} from '@/lib/format';

describe('formatAmount', () => {
  it('converts the smallest unit to whole tokens', () => {
    expect(formatAmount('500000000', 'XLM')).toBe('50 XLM');
  });

  it('keeps significant decimals and drops trailing zeros', () => {
    expect(formatAmount('12345000', 'XLM')).toBe('1.2345 XLM');
  });

  it('groups thousands and handles amounts beyond Number precision', () => {
    expect(formatAmount('123456789012345670000000', 'USDC')).toBe('12,345,678,901,234,567 USDC');
  });

  it('supports zero and negatives', () => {
    expect(formatAmount('0', 'XLM')).toBe('0 XLM');
    expect(formatAmount('-10000000', 'XLM')).toBe('-1 XLM');
  });
});

describe('formatTimeUntil', () => {
  const now = new Date('2026-12-18T00:00:00Z');
  const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);

  it('shows days and hours when more than a day away', () => {
    expect(formatTimeUntil(later(2 * 1440 + 4 * 60 + 10), now)).toBe('2 days, 4 hrs');
  });

  it('shows hours and minutes when under a day', () => {
    expect(formatTimeUntil(later(61), now)).toBe('1 hr, 1 min');
  });

  it('shows minutes when under an hour', () => {
    expect(formatTimeUntil(later(5), now)).toBe('5 mins');
  });

  it('shows "Now" once the time has passed', () => {
    expect(formatTimeUntil(later(-3), now)).toBe('Now');
  });
});

describe('parseAmount', () => {
  it('converts whole and decimal input to the smallest unit', () => {
    expect(parseAmount('50')).toBe(500000000n);
    expect(parseAmount('12.5')).toBe(125000000n);
    expect(parseAmount(' 0.0000001 ')).toBe(1n);
  });

  it('rejects zero, negatives, too many decimals and garbage', () => {
    for (const input of ['0', '0.0', '-1', '1.00000001', 'abc', '', '1e3']) {
      expect(parseAmount(input)).toBeNull();
    }
  });
});

describe('multiplyAmount and sumAmounts', () => {
  it('work on amount strings beyond Number precision', () => {
    expect(multiplyAmount('500000000', 6)).toBe('3000000000');
    expect(sumAmounts(['1', '2', '9007199254740993'])).toBe('9007199254740996');
    expect(sumAmounts([])).toBe('0');
  });
});

describe('formatCadence and formatDuration', () => {
  it('names the usual cycle lengths', () => {
    expect(formatCadence(7 * 86400)).toBe('Weekly');
    expect(formatCadence(14 * 86400)).toBe('Every 2 weeks');
    expect(formatCadence(30 * 86400)).toBe('Monthly');
  });

  it('falls back to the largest whole unit', () => {
    expect(formatCadence(3 * 86400)).toBe('Every 3 days');
    expect(formatDuration(60)).toBe('1 min');
    expect(formatDuration(7200)).toBe('2 hrs');
    expect(formatDuration(90)).toBe('90 secs');
  });
});

describe('formatDate', () => {
  it('formats an ISO date in UTC', () => {
    expect(formatDate('2027-01-05T23:30:00Z')).toBe('Jan 5, 2027');
  });
});
