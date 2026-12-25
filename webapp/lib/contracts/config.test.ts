import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ContractsConfigError,
  getContractsConfig,
  TESTNET_FACTORY_CONTRACT_ID,
} from '@/lib/contracts/config';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getContractsConfig', () => {
  it('defaults to the testnet RPC and the deployed testnet factory', () => {
    vi.stubEnv('NEXT_PUBLIC_STELLAR_NETWORK', '');
    vi.stubEnv('NEXT_PUBLIC_STELLAR_RPC_URL', '');
    vi.stubEnv('NEXT_PUBLIC_FACTORY_CONTRACT_ID', '');
    expect(getContractsConfig()).toEqual({
      network: 'testnet',
      networkPassphrase: 'Test SDF Network ; September 2015',
      rpcUrl: 'https://soroban-testnet.stellar.org',
      factoryContractId: TESTNET_FACTORY_CONTRACT_ID,
    });
  });

  it('uses the environment overrides', () => {
    vi.stubEnv('NEXT_PUBLIC_STELLAR_RPC_URL', 'https://rpc.example.org');
    vi.stubEnv('NEXT_PUBLIC_FACTORY_CONTRACT_ID', 'CFACTORY');
    const config = getContractsConfig();
    expect(config.rpcUrl).toBe('https://rpc.example.org');
    expect(config.factoryContractId).toBe('CFACTORY');
  });

  it('requires an RPC URL and factory on mainnet', () => {
    vi.stubEnv('NEXT_PUBLIC_STELLAR_NETWORK', 'public');
    vi.stubEnv('NEXT_PUBLIC_STELLAR_RPC_URL', '');
    vi.stubEnv('NEXT_PUBLIC_FACTORY_CONTRACT_ID', '');
    expect(() => getContractsConfig()).toThrow(ContractsConfigError);

    vi.stubEnv('NEXT_PUBLIC_STELLAR_RPC_URL', 'https://mainnet.example.org');
    expect(() => getContractsConfig()).toThrow(/NEXT_PUBLIC_FACTORY_CONTRACT_ID/);

    vi.stubEnv('NEXT_PUBLIC_FACTORY_CONTRACT_ID', 'CMAIN');
    expect(getContractsConfig().networkPassphrase).toBe(
      'Public Global Stellar Network ; September 2015',
    );
  });
});
