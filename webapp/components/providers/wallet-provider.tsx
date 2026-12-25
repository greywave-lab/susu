'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  connectWallet,
  disconnectWallet,
  getConnectedAddress,
  onWalletAddressChange,
} from '@/services/wallet/wallet-service';

export interface WalletState {
  /** The connected wallet's public key, or null if none is connected. */
  address: string | null;
  /** True while the picker modal is open and a connection is being made. */
  isConnecting: boolean;
  /** Set when the last connect attempt failed; cleared on the next try. */
  error: string | null;
  /**
   * Opens the wallet picker (Freighter, LOBSTR, and others). Resolves to the
   * connected address, or null if the user closed the picker or it failed
   * (then `error` says why).
   */
  connect: () => Promise<string | null>;
  disconnect: () => Promise<void>;
}

const WalletContext = createContext<WalletState | null>(null);

function shortenAddress(address: string): string {
  return `${address.slice(0, 4)}...${address.slice(-4)}`;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    let cancelled = false;
    getConnectedAddress()
      .then((existing) => {
        if (!cancelled) setAddress(existing);
      })
      .catch(() => {});
    onWalletAddressChange((next) => setAddress(next))
      .then((unsubscribe) => {
        if (cancelled) {
          unsubscribe();
        } else {
          unsubscribeRef.current = unsubscribe;
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      unsubscribeRef.current?.();
    };
  }, []);

  const connect = useCallback(async (): Promise<string | null> => {
    setIsConnecting(true);
    setError(null);
    try {
      const account = await connectWallet();
      setAddress(account.address);
      return account.address;
    } catch (err) {
      // The kit rejects with a plain `{ code, message }` object, not an Error instance.
      const message =
        (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string'
          ? err.message
          : null) ?? 'Could not connect to the wallet.';
      // Rejected with this message when the user closes the picker — not a real error.
      if (message !== 'The user closed the modal.') setError(message);
      return null;
    } finally {
      setIsConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    await disconnectWallet();
    setAddress(null);
  }, []);

  return (
    <WalletContext.Provider value={{ address, isConnecting, error, connect, disconnect }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet(): WalletState {
  const wallet = useContext(WalletContext);
  if (!wallet) throw new Error('useWallet must be used inside <WalletProvider>');
  return wallet;
}

export { shortenAddress };
