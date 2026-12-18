import { describe, expect, it } from 'vitest';
import { toCircleSummary, type CircleDto } from '@/services/circles/circle-dto';

const dto: CircleDto = {
  address: 'CABCDEFGHIJKLMNOPQRSTUVWXYZ234567ABCDEFGHIJKLMNOPQRSTUV',
  name: 'Sunday Best Circle',
  memberCount: 5,
  contributionAmount: '500000000',
  tokenSymbol: 'XLM',
  nextPayoutAt: '2026-12-20T04:00:00Z',
  isYourTurn: true,
};
const now = new Date('2026-12-18T00:00:00Z');

describe('toCircleSummary', () => {
  it('maps backend fields to display-ready labels', () => {
    expect(toCircleSummary(dto, now)).toMatchObject({
      id: dto.address,
      name: 'Sunday Best Circle',
      memberCount: 5,
      amountLabel: '50 XLM',
      potLabel: '250 XLM',
      nextPayoutLabel: '2 days, 4 hrs',
      isYourTurn: true,
    });
  });

  it('names unnamed circles after their address', () => {
    expect(toCircleSummary({ ...dto, name: null }, now).name).toBe('Circle CABC…STUV');
  });

  it('shows "Not started" for circles still forming', () => {
    expect(toCircleSummary({ ...dto, nextPayoutAt: null }, now).nextPayoutLabel).toBe(
      'Not started',
    );
  });

  it('gives the same circle the same colour every time', () => {
    expect(toCircleSummary(dto, now).color).toBe(toCircleSummary(dto, now).color);
    expect(['indigo', 'terra', 'gold']).toContain(toCircleSummary(dto, now).color);
  });
});
