import type { BrowserContext } from '@playwright/test';

/**
 * Gives the browser a session cookie, so proxy.ts lets it into the pages
 * that need sign-in (/profile, /groups/new). The proxy only checks that the
 * cookie exists; these specs never call routes that need a real session.
 */
export async function withSessionCookie(context: BrowserContext, baseURL: string | undefined) {
  if (!baseURL) throw new Error('baseURL is not set');
  await context.addCookies([{ name: 'susu_session', value: 'e2e', url: baseURL }]);
}
