import { describe, expect, it } from 'vitest';
import { formatAmount, formatTimeUntil } from '@/lib/format';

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
