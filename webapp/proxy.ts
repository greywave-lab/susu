import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, signInRedirect } from '@/lib/auth/route-guard';

/**
 * Sends visitors without a session cookie away from pages that need a
 * signed-in wallet, to `/?signin=1&next=<page>`, where the app shell offers
 * sign-in and returns them afterwards. The cookie is the backend's (set
 * through the /api rewrite, so it's first-party here); only its presence is
 * checked, and the backend still verifies it on every API call.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const target = signInRedirect(pathname, search, request.cookies.has(SESSION_COOKIE));
  return target ? NextResponse.redirect(new URL(target, request.url)) : NextResponse.next();
}

export const config = {
  // Constants only (read at build time). Keep in sync with PROTECTED_PATHS.
  matcher: ['/profile/:path*', '/groups/new'],
};
