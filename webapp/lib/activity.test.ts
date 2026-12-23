import { describe, expect, it } from 'vitest';
import { describeEvent, hasContributed, newestFirst } from '@/lib/activity';
import type { ChainEvent } from '@/lib/domain/types';

const YOU = 'GDPQYF3TVWJMU5O3XE5OLELR5T5JS2M7JTTSRERAAUFIEMYFNHZKIW34';
const KOFI = 'GDCCQHMBSRACCJQXSHDGH7WJCYCVST6VYDOFC4ORHMVD6JRZLI4ZXSSJ';
const CIRCLE = 'CALLKM364UICPA2XORWCF6Z76EBSSWB6C6RVAIYBG5DP2B5BRVF2XRAT';

const event = (name: string, topics: unknown[], data: unknown, ledger = 10): ChainEvent => ({
  contractAddress: CIRCLE,
  circleAddress: CIRCLE,
  name,
  ledger,
  ledgerClosedAt: '2027-01-05T10:42:00Z',
  txHash: 'abc',
  eventIndex: 0,
  topics,
  data,
});

const describeIt = (e: ChainEvent) => describeEvent(e, { symbol: 'XLM', viewer: YOU });

describe('describeEvent', () => {
  it('describes joining, with the stake and a 1-based position', () => {
    expect(
      describeIt(event('member_joined', [KOFI], { position: 1, stake: '500000000' })),
    ).toMatchObject({
      kind: 'joined',
      title: 'GDCC…XSSJ joined',
      detail: 'Position 2 · 50 XLM stake locked',
    });
  });

  it('calls the viewer "You"', () => {
    expect(
      describeIt(event('contribution_made', [YOU], { cycle: 2, amount: '500000000' })),
    ).toMatchObject({ kind: 'contribution', title: 'You contributed', detail: '50 XLM · cycle 2' });
  });

  it('describes slashing, including a miss with no stake left', () => {
    expect(
      describeIt(event('stake_slashed', [KOFI], { cycle: 3, amount: '500000000' })).detail,
    ).toBe('50 XLM taken from their stake to cover it');
    expect(describeIt(event('stake_slashed', [KOFI], { cycle: 3, amount: '0' })).detail).toBe(
      'No stake left to cover it',
    );
  });

  it('reads u64 deadlines given as seconds', () => {
    const entry = describeIt(
      event('cycle_started', [2], { recipient: YOU, deadline: '1799999999' }),
    );
    expect(entry.title).toBe('Cycle 2 started');
    expect(entry.detail).toMatch(/^You receives the pot · due /);
  });

  it('describes invites, payouts and completion', () => {
    expect(describeIt(event('member_invited', [KOFI], {})).title).toBe('GDCC…XSSJ invited');
    expect(describeIt(event('invite_revoked', [KOFI], {})).title).toBe(
      'Invite for GDCC…XSSJ revoked',
    );
    expect(
      describeIt(event('payout_released', [KOFI], { cycle: 1, amount: '2000000000' })),
    ).toMatchObject({ kind: 'payout', detail: '200 XLM · cycle 1' });
    expect(describeIt(event('group_completed', [], {})).kind).toBe('completed');
  });

  it('falls back gracefully for unknown or malformed events', () => {
    expect(describeIt(event('something_new', 'x' as unknown as unknown[], null))).toMatchObject({
      kind: 'other',
      title: 'something new',
    });
  });
});

describe('hasContributed', () => {
  const events = [event('contribution_made', [YOU], { cycle: '2', amount: '1' })];

  it('matches the member and the cycle', () => {
    expect(hasContributed(events, YOU, 2)).toBe(true);
    expect(hasContributed(events, YOU, 1)).toBe(false);
    expect(hasContributed(events, KOFI, 2)).toBe(false);
    expect(hasContributed(events, null, 2)).toBe(false);
  });
});

describe('newestFirst', () => {
  it('orders by ledger, newest first', () => {
    const sorted = newestFirst([
      event('a', [], {}, 1),
      event('b', [], {}, 3),
      event('c', [], {}, 2),
    ]);
    expect(sorted.map((e) => e.name)).toEqual(['b', 'c', 'a']);
  });
});
