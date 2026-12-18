import { describe, expect, it } from 'vitest';
import { MockSusuContractService } from '@/services/contracts/mock-susu-contract-service';

describe('MockSusuContractService', () => {
  it('returns a fake circle address and transaction for createCircle', async () => {
    const service = new MockSusuContractService();

    const result = await service.createCircle({
      tokenAddress: 'CTOKEN',
      contributionAmount: 500000000n,
      cycleDurationSecs: 604800,
      maxMembers: 5,
    });

    expect(result.circleAddress).toMatch(/^CMOCK/);
    expect(result.circleAddress).toHaveLength(56);
    expect(result.hash).toBe('mock-tx-1');
  });

  it('records every call in order with unique hashes', async () => {
    const service = new MockSusuContractService();

    const join = await service.joinCircle('C1');
    const pay = await service.contribute('C1');
    await service.advanceCycle('C1');

    expect(join.hash).not.toBe(pay.hash);
    expect(service.calls.map((call) => call.method)).toEqual([
      'joinCircle',
      'contribute',
      'advanceCycle',
    ]);
    expect(service.calls[0].args).toEqual(['C1']);
  });
});
