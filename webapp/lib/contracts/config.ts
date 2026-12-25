import { getStellarNetworkName, type StellarNetworkName } from '@/services/wallet/wallet-service';

/**
 * Where the Susu contracts live and how to reach them, per Stellar network.
 * Every value can be overridden with a NEXT_PUBLIC_ variable (inlined at build
 * time); testnet has working defaults, the deployed factory included.
 */

export const NETWORK_PASSPHRASES: Record<StellarNetworkName, string> = {
  testnet: 'Test SDF Network ; September 2015',
  public: 'Public Global Stellar Network ; September 2015',
  futurenet: 'Test SDF Future Network ; October 2022',
};

const DEFAULT_RPC_URLS: Record<StellarNetworkName, string | undefined> = {
  testnet: 'https://soroban-testnet.stellar.org',
  futurenet: 'https://rpc-futurenet.stellar.org',
  // Mainnet has no free public RPC from SDF: set NEXT_PUBLIC_STELLAR_RPC_URL.
  public: undefined,
};

/** The factory deployed on testnet (see contracts/documentation/environment-registry.toml). */
export const TESTNET_FACTORY_CONTRACT_ID =
  'CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH';

const DEFAULT_FACTORY_IDS: Record<StellarNetworkName, string | undefined> = {
  testnet: TESTNET_FACTORY_CONTRACT_ID,
  futurenet: undefined,
  public: undefined,
};

export interface ContractsConfig {
  network: StellarNetworkName;
  networkPassphrase: string;
  rpcUrl: string;
  factoryContractId: string;
}

export class ContractsConfigError extends Error {}

/** The contracts configuration for the configured network. Throws if a required value is missing. */
export function getContractsConfig(): ContractsConfig {
  const network = getStellarNetworkName();
  const rpcUrl = process.env.NEXT_PUBLIC_STELLAR_RPC_URL?.trim() || DEFAULT_RPC_URLS[network];
  const factoryContractId =
    process.env.NEXT_PUBLIC_FACTORY_CONTRACT_ID?.trim() || DEFAULT_FACTORY_IDS[network];
  if (!rpcUrl) {
    throw new ContractsConfigError(`Set NEXT_PUBLIC_STELLAR_RPC_URL for the ${network} network.`);
  }
  if (!factoryContractId) {
    throw new ContractsConfigError(
      `Set NEXT_PUBLIC_FACTORY_CONTRACT_ID for the ${network} network.`,
    );
  }
  return { network, networkPassphrase: NETWORK_PASSPHRASES[network], rpcUrl, factoryContractId };
}
