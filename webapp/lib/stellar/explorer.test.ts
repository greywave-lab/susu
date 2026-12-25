import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountUrl, contractUrl, transactionUrl } from '@/lib/stellar/explorer';

const TX = 'f'.repeat(64);

describe('explorer links', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('points at stellar.expert on testnet by default', () => {
    vi.stubEnv('NEXT_PUBLIC_STELLAR_NETWORK', '');
    expect(transactionUrl(TX)).toBe(`https://stellar.expert/explorer/testnet/tx/${TX}`);
    expect(contractUrl('C1')).toBe('https://stellar.expert/explorer/testnet/contract/C1');
    expect(accountUrl('G1')).toBe('https://stellar.expert/explorer/testnet/account/G1');
  });

  it('follows NEXT_PUBLIC_STELLAR_NETWORK', () => {
    vi.stubEnv('NEXT_PUBLIC_STELLAR_NETWORK', 'public');
    expect(transactionUrl(TX)).toBe(`https://stellar.expert/explorer/public/tx/${TX}`);
  });
});
