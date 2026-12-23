import { describe, expect, it } from 'vitest';
import { isContractAddress } from '@/lib/stellar/address';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';

describe('MockSusuContractService', () => {
  it('returns a valid circle address and a fake transaction for createCircle', async () => {
    const service = new MockSusuContractService();

    const result = await service.createCircle({
      tokenAddress: 'CTOKEN',
      contributionAmount: 500000000n,
      cycleDurationSecs: 604800,
      maxMembers: 5,
      firstDue: new Date('2027-02-01T00:00:00Z'),
      inviteOnly: true,
    });

    expect(isContractAddress(result.circleAddress)).toBe(true);
    expect(result.hash).toBe('mock-tx-1');
    expect(service.calls[0].args[0]).toMatchObject({ inviteOnly: true, maxMembers: 5 });
  });

  it('records every call in order with unique hashes', async () => {
    const service = new MockSusuContractService();

    const join = await service.joinCircle('C1');
    const pay = await service.contribute('C1');
    await service.advanceCycle('C1');
    await service.inviteMembers('C1', ['GA', 'GB']);
    await service.revokeInvite('C1', 'GA');

    expect(join.hash).not.toBe(pay.hash);
    expect(service.calls.map((call) => call.method)).toEqual([
      'joinCircle',
      'contribute',
      'advanceCycle',
      'inviteMembers',
      'revokeInvite',
    ]);
    expect(service.calls[3].args).toEqual(['C1', ['GA', 'GB']]);
  });
});
