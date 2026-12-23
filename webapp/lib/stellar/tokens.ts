import type { StellarNetworkName } from '@/services/wallet/wallet-service';

/** A token a circle can save in: a Stellar Asset Contract (SAC). */
export interface TokenInfo {
  symbol: string;
  /** The SAC address on the network. */
  address: string;
  /** Stellar assets use 7 decimal places. */
  decimals: number;
}

/**
 * The assets the create form offers, per network. Each address is the asset's
 * Stellar Asset Contract (`Asset.contractId(networkPassphrase)`): native XLM,
 * and Circle's USDC (testnet issuer GBBD47…LFLA5, public issuer GA5ZSE…KZVN).
 */
export const TOKENS: Record<StellarNetworkName, TokenInfo[]> = {
  testnet: [
    {
      symbol: 'XLM',
      address: 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC',
      decimals: 7,
    },
    {
      symbol: 'USDC',
      address: 'CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA',
      decimals: 7,
    },
  ],
  public: [
    {
      symbol: 'XLM',
      address: 'CAS3J7GYLGXMF6TDJBBYYSE3HQ6BBSMLNUQ34T6TZMYMW2EVH34XOWMA',
      decimals: 7,
    },
    {
      symbol: 'USDC',
      address: 'CCW67TSZV3SSS2HXMBQ5JFGCKJNXKZM7UQUWUZPUTHXSTZLEO7SJMI75',
      decimals: 7,
    },
  ],
  futurenet: [
    {
      symbol: 'XLM',
      address: 'CB64D3G7SM2RTH6JSGG34DDTFTQ5CFDKVDZJZSODMCX4NJ2HV2KN7OHT',
      decimals: 7,
    },
  ],
};

const ALL_TOKENS = Object.values(TOKENS).flat();

/**
 * The symbol and decimals for a circle's token. Unknown tokens still format,
 * labelled with their shortened address.
 */
export function tokenInfo(address: string): TokenInfo {
  return (
    ALL_TOKENS.find((token) => token.address === address) ?? {
      symbol: `${address.slice(0, 4)}…`,
      address,
      decimals: 7,
    }
  );
}
