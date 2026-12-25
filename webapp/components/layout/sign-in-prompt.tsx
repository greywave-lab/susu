'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@/components/providers/session-provider';
import { NEXT_PARAM, safeNextPath, SIGN_IN_PARAM } from '@/lib/auth/route-guard';

/**
 * Shown when proxy.ts sent the visitor here (`?signin=1&next=/profile`)
 * because the page they asked for needs a signed-in wallet. Offers sign-in,
 * then returns them to that page.
 */
export function SignInPrompt() {
  const params = useSearchParams();
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const session = useSession();
  const requested = params?.get(SIGN_IN_PARAM) === '1';
  const next = safeNextPath(params?.get(NEXT_PARAM));

  useEffect(() => {
    if (!requested || session.status !== 'signed-in') return;
    router.replace(next ?? pathname);
  }, [requested, session.status, next, pathname, router]);

  if (!requested || session.status === 'signed-in') return null;
  return (
    <div className="sign-in-prompt" role="status">
      <p>
        {next
          ? 'Sign in with your wallet to open that page.'
          : 'Sign in with your wallet to continue.'}
      </p>
      <button
        type="button"
        className="wallet-button"
        disabled={session.status === 'loading' || session.isSigningIn}
        onClick={() => void session.signIn()}
      >
        {session.isSigningIn ? 'Signing in...' : 'Sign in'}
      </button>
      {session.error ? <p className="sign-in-error">{session.error}</p> : null}
    </div>
  );
}
