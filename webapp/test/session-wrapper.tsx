import type { ReactNode } from 'react';
import { SessionProvider } from '@/components/providers/session-provider';
import { WalletProvider } from '@/components/providers/wallet-provider';
import type { AuthService } from '@/services/auth/auth-service';
import type { WalletSigner } from '@/services/wallet/wallet-signer';

/**
 * Wallet and session providers around `children`, with a fake backend and
 * wallet signer. Mock '@/services/wallet/wallet-service' in the test file to
 * control what the wallet picker returns.
 */
export function sessionWrapper({ auth, signer }: { auth: AuthService; signer: WalletSigner }) {
  return function SessionWrapper({ children }: { children: ReactNode }) {
    return (
      <WalletProvider>
        <SessionProvider auth={auth} signer={signer}>
          {children}
        </SessionProvider>
      </WalletProvider>
    );
  };
}
