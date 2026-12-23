import { getStellarNetworkName } from '@/services/wallet/wallet-service';

/** stellar.expert links for the configured network. */
function base(): string {
  const network = getStellarNetworkName();
  return `https://stellar.expert/explorer/${network === 'public' ? 'public' : network}`;
}

export function transactionUrl(hash: string): string {
  return `${base()}/tx/${hash}`;
}

export function contractUrl(address: string): string {
  return `${base()}/contract/${address}`;
}

export function accountUrl(address: string): string {
  return `${base()}/account/${address}`;
}
