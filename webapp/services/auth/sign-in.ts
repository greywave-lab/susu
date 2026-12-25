import type { SignedIn } from '@/lib/domain/session';
import type { AuthService } from '@/services/auth/auth-service';
import type { WalletSigner } from '@/services/wallet/wallet-signer';

export interface SignInDeps {
  auth: AuthService;
  signer: WalletSigner;
}

/**
 * Wallet sign-in, start to finish:
 * 1. ask the backend for a challenge transaction for `address`,
 * 2. have the wallet sign it for the network the challenge names,
 * 3. send it back, and the backend sets the httpOnly session cookie.
 *
 * The challenge is never submitted to the network; signing it only proves
 * the wallet holds the key for `address`.
 */
export async function signInWithWallet(
  address: string,
  { auth, signer }: SignInDeps,
): Promise<SignedIn> {
  const challenge = await auth.challenge(address);
  const signed = await signer.signTransaction(challenge.transaction, {
    address,
    networkPassphrase: challenge.networkPassphrase,
  });
  return auth.verify(signed);
}

/** A readable message from whatever the wallet kit or the API threw. */
export function signInErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  // The wallet kit rejects with a plain `{ code, message }` object.
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return 'Sign-in failed. Please try again.';
}
