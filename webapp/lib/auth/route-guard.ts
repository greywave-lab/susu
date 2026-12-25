/**
 * Which pages need a signed-in wallet, and where to send visitors who aren't.
 * Used by proxy.ts, which runs before the page renders. It can only check
 * that the session cookie exists (the backend owns the secret that signs it),
 * so this is a convenience redirect: the backend still checks the session on
 * every request that needs one.
 */

/** Name of the backend's httpOnly session cookie (backend/src/auth/auth.constants.ts). */
export const SESSION_COOKIE = 'susu_session';

/** Pages that need a signed-in wallet. Keep in sync with `config.matcher` in proxy.ts. */
export const PROTECTED_PATHS = ['/profile', '/groups/new'] as const;

/** Query parameter that asks the app shell to open sign-in. */
export const SIGN_IN_PARAM = 'signin';
/** Query parameter with the page to return to after signing in. */
export const NEXT_PARAM = 'next';

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * Where to redirect a request for `pathname` (with `search`, e.g. "?a=1"), or
 * null to let it through.
 */
export function signInRedirect(
  pathname: string,
  search: string,
  hasSessionCookie: boolean,
): string | null {
  if (hasSessionCookie || !isProtectedPath(pathname)) return null;
  const params = new URLSearchParams({ [SIGN_IN_PARAM]: '1', [NEXT_PARAM]: pathname + search });
  return `/?${params.toString()}`;
}

/**
 * The page to go to after signing in, from the `next` parameter. Only paths
 * on this site are allowed, so the parameter can't send people elsewhere
 * (`//evil.example`, `https://...`).
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return null;
  return next;
}
