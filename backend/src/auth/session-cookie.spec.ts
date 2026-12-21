import { testAuthSettings } from '../../test/support/auth.js';
import { clearedSessionCookieOptions, sessionCookieOptions } from './session-cookie.js';

describe('session cookie options', () => {
  it('is httpOnly, Secure, SameSite=Lax and lives as long as the session', () => {
    expect(sessionCookieOptions(testAuthSettings({ JWT_TTL_SECONDS: '900' }))).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 900_000,
    });
  });

  it('drops Secure when COOKIE_SECURE is off, for local http', () => {
    expect(sessionCookieOptions(testAuthSettings({ COOKIE_SECURE: 'false' })).secure).toBe(false);
  });

  it('clears with the same attributes and no maxAge', () => {
    const cleared = clearedSessionCookieOptions(testAuthSettings());
    expect(cleared).toEqual({ httpOnly: true, secure: true, sameSite: 'lax', path: '/' });
  });
});
