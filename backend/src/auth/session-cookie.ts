import type { CookieOptions } from 'express';
import type { AuthSettings } from './auth.settings.js';

/**
 * Options for the session cookie. httpOnly keeps it away from page scripts,
 * SameSite=Lax stops it being sent on cross-site POSTs, and Secure limits it
 * to HTTPS except in local development.
 */
export function sessionCookieOptions(settings: AuthSettings): CookieOptions {
  return {
    httpOnly: true,
    secure: settings.cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: settings.sessionTtlSeconds * 1000,
  };
}

/** The same cookie, expired, so the browser deletes it. */
export function clearedSessionCookieOptions(settings: AuthSettings): CookieOptions {
  const { maxAge: _maxAge, ...rest } = sessionCookieOptions(settings);
  return rest;
}
