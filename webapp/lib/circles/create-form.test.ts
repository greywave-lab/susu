import { describe, expect, it } from 'vitest';
import { validateCreateForm, type CreateFormValues } from '@/lib/circles/create-form';

const NOW = new Date('2027-01-10T12:00:00Z');
const XLM = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';

const values = (overrides: Partial<CreateFormValues> = {}): CreateFormValues => ({
  tokenAddress: XLM,
  amount: '50',
  cadence: 'weekly',
  maxMembers: 6,
  firstDue: '',
  inviteOnly: false,
  ...overrides,
});

describe('validateCreateForm', () => {
  it('builds the GroupConfig for create_group', () => {
    expect(validateCreateForm(values({ inviteOnly: true }), NOW)).toEqual({
      ok: true,
      input: {
        tokenAddress: XLM,
        contributionAmount: 500000000n,
        cycleDurationSecs: 604800,
        maxMembers: 6,
        firstDue: undefined,
        inviteOnly: true,
      },
    });
  });

  it('accepts a first due date in the future, up to a year ahead', () => {
    const result = validateCreateForm(values({ firstDue: '2027-01-20T09:00:00Z' }), NOW);
    expect(result.ok && result.input.firstDue?.toISOString()).toBe('2027-01-20T09:00:00.000Z');
  });

  it('rejects a first due date now, in the past or more than a year ahead', () => {
    for (const firstDue of [
      '2027-01-10T12:00:00Z',
      '2026-12-01T00:00:00Z',
      '2028-01-11T00:00:00Z',
    ]) {
      const result = validateCreateForm(values({ firstDue }), NOW);
      expect(result.ok).toBe(false);
      expect(!result.ok && result.errors.firstDue).toBeTruthy();
    }
  });

  it('enforces the contract limits on amount and members', () => {
    for (const bad of [
      values({ amount: '0' }),
      values({ amount: 'abc' }),
      values({ maxMembers: 1 }),
      values({ maxMembers: 13 }),
    ]) {
      expect(validateCreateForm(bad, NOW).ok).toBe(false);
    }
    expect(validateCreateForm(values({ maxMembers: 2 }), NOW).ok).toBe(true);
    expect(validateCreateForm(values({ maxMembers: 12 }), NOW).ok).toBe(true);
  });

  it('maps the cycle lengths to seconds', () => {
    const seconds = (cadence: CreateFormValues['cadence']) => {
      const result = validateCreateForm(values({ cadence }), NOW);
      return result.ok ? result.input.cycleDurationSecs : 0;
    };
    expect(seconds('biweekly')).toBe(14 * 86400);
    expect(seconds('monthly')).toBe(30 * 86400);
  });
});
