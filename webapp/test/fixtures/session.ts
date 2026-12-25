import { vi } from 'vitest';
import type { AuthChallenge, Session, SignedIn } from '@/lib/domain/session';
import type { AuthService } from '@/services/auth/auth-service';
import type { WalletSigner } from '@/services/wallet/wallet-signer';

/** A valid testnet account address, for sign-in tests. */
export const WALLET = 'GDMVDJJ5DS6LR4AV3ZLFWDIGGFRIJIRWY6JJXPYEO2F2SW4CD5XIIQED';

export function challenge(): AuthChallenge {
  return {
    transaction: 'challenge-xdr',
    networkPassphrase: 'Test SDF Network ; September 2015',
    expiresAt: '2026-12-25T12:05:00.000Z',
  };
}

export function signedIn(walletAddress = WALLET): SignedIn {
  return {
    walletAddress,
    profile: {
      walletAddress,
      displayName: null,
      avatarPath: null,
      avatarUrl: null,
      createdAt: '2026-12-25T12:00:00.000Z',
      updatedAt: '2026-12-25T12:00:00.000Z',
    },
    expiresAt: '2027-01-01T12:00:00.000Z',
  };
}

/**
 * An AuthService that behaves like the backend: verify sets the "cookie",
 * me() reads it, logout clears it. Start signed in with `{ session }`.
 */
export function fakeAuthService({ session = null }: { session?: Session | null } = {}) {
  let current = session;
  const auth = {
    challenge: vi.fn<(address: string) => Promise<AuthChallenge>>(async () => challenge()),
    verify: vi.fn<(xdr: string) => Promise<SignedIn>>(async () => {
      const result = signedIn();
      current = { walletAddress: result.walletAddress, profile: result.profile };
      return result;
    }),
    me: vi.fn<() => Promise<Session | null>>(async () => current),
    logout: vi.fn<() => Promise<void>>(async () => {
      current = null;
    }),
  } satisfies AuthService;
  return auth;
}

/** A wallet that "signs" by prefixing the XDR, so tests can see what was signed. */
export function fakeSigner() {
  return {
    signTransaction: vi.fn<WalletSigner['signTransaction']>(async (xdr) => `signed:${xdr}`),
  } satisfies WalletSigner;
}
