/**
 * Connects the browser to a Stellar wallet (Freighter, LOBSTR, and others)
 * through @creit.tech/stellar-wallets-kit. The kit renders its own picker
 * modal, so this module only needs to initialize it once, open that modal,
 * and expose the connected address. Client-only: every export here touches
 * `window`, so call these only from 'use client' code, never during SSR.
 *
 * Freighter is the kit's `VarialModule`: Freighter was renamed Varial, and
 * the kit's `modules/freighter` entry point is an alias for the same module,
 * so registering both would list the wallet twice.
 *
 * Freighter and LOBSTR's own modules only detect their desktop browser
 * extension (there's no extension on a phone), so on mobile they fall back
 * to the wallet's download page. WalletConnect is what actually lets a
 * mobile browser deep-link into an already-installed wallet app, which is
 * why it's included whenever a project ID is configured.
 */

export interface WalletAccount {
  address: string;
}

export type StellarNetworkName = 'testnet' | 'public' | 'futurenet';

/** Which Stellar network the wallet should sign for. Defaults to testnet. */
export function getStellarNetworkName(): StellarNetworkName {
  const raw = process.env.NEXT_PUBLIC_STELLAR_NETWORK?.trim().toLowerCase();
  return raw === 'public' || raw === 'futurenet' ? raw : 'testnet';
}

let kitReady: Promise<typeof import('@creit.tech/stellar-wallets-kit')> | null = null;

async function loadKit() {
  if (typeof window === 'undefined') {
    throw new Error('The wallet kit is client-only; it cannot run during server rendering.');
  }
  if (!kitReady) {
    kitReady = (async () => {
      const [kit, { VarialModule }, { LobstrModule }] = await Promise.all([
        import('@creit.tech/stellar-wallets-kit'),
        import('@creit.tech/stellar-wallets-kit/modules/varial'),
        import('@creit.tech/stellar-wallets-kit/modules/lobstr'),
      ]);
      const network = getStellarNetworkName();
      // VarialModule is Freighter (renamed Varial).
      const modules = [new VarialModule(), new LobstrModule()];

      const walletConnectProjectId = process.env.NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID?.trim();
      if (walletConnectProjectId) {
        const { WalletConnectModule } =
          await import('@creit.tech/stellar-wallets-kit/modules/wallet-connect');
        modules.push(
          new WalletConnectModule({
            projectId: walletConnectProjectId,
            metadata: {
              name: 'Susu',
              description: 'A trustless rotating savings circle on Stellar.',
              url: window.location.origin,
              icons: [`${window.location.origin}/icon.svg`],
            },
          }),
        );
      }

      kit.StellarWalletsKit.init({
        modules,
        network:
          network === 'public'
            ? kit.Networks.PUBLIC
            : network === 'futurenet'
              ? kit.Networks.FUTURENET
              : kit.Networks.TESTNET,
      });
      return kit;
    })();
  }
  return kitReady;
}

/** Opens the wallet picker modal; resolves once the user connects one. */
export async function connectWallet(): Promise<WalletAccount> {
  const { StellarWalletsKit } = await loadKit();
  const { address } = await StellarWalletsKit.authModal();
  return { address };
}

export async function disconnectWallet(): Promise<void> {
  const { StellarWalletsKit } = await loadKit();
  await StellarWalletsKit.disconnect();
}

/** The address already connected this session, if any. */
export async function getConnectedAddress(): Promise<string | null> {
  const { StellarWalletsKit } = await loadKit();
  try {
    const { address } = await StellarWalletsKit.getAddress();
    return address;
  } catch {
    return null;
  }
}

/** Fires whenever the connected address changes (connect, disconnect, or wallet switch). */
export async function onWalletAddressChange(
  callback: (address: string | null) => void,
): Promise<() => void> {
  const { StellarWalletsKit, KitEventType } = await loadKit();
  return StellarWalletsKit.on(KitEventType.STATE_UPDATED, (event) => {
    callback(event.payload.address ?? null);
  });
}
