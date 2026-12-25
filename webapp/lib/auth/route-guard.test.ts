import { describe, expect, it } from 'vitest';
import { isProtectedPath, safeNextPath, signInRedirect } from '@/lib/auth/route-guard';

describe('isProtectedPath', () => {
  it('covers the profile and the create-circle page, and nothing else', () => {
    expect(isProtectedPath('/profile')).toBe(true);
    expect(isProtectedPath('/profile/edit')).toBe(true);
    expect(isProtectedPath('/groups/new')).toBe(true);

    expect(isProtectedPath('/')).toBe(false);
    expect(isProtectedPath('/groups')).toBe(false);
    expect(
      isProtectedPath('/groups/CBLOTTPHB3H7PWC6TLE7WDQXHBO5PCLPIZ7TQSAEOSGKVNLSMO5F2ZTV'),
    ).toBe(false);
    expect(isProtectedPath('/profiles')).toBe(false);
    expect(isProtectedPath('/activity')).toBe(false);
  });
});

describe('signInRedirect', () => {
  it('sends visitors without a session to sign in, remembering the page', () => {
    expect(signInRedirect('/profile', '', false)).toBe('/?signin=1&next=%2Fprofile');
    expect(signInRedirect('/groups/new', '?token=xlm', false)).toBe(
      '/?signin=1&next=%2Fgroups%2Fnew%3Ftoken%3Dxlm',
    );
  });

  it('lets signed-in visitors and public pages through', () => {
    expect(signInRedirect('/profile', '', true)).toBeNull();
    expect(signInRedirect('/groups', '', false)).toBeNull();
    expect(signInRedirect('/', '?signin=1', false)).toBeNull();
  });
});

describe('safeNextPath', () => {
  it('allows only paths on this site', () => {
    expect(safeNextPath('/profile')).toBe('/profile');
    expect(safeNextPath('/groups/new?token=xlm')).toBe('/groups/new?token=xlm');

    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath('')).toBeNull();
    expect(safeNextPath('https://evil.example')).toBeNull();
    expect(safeNextPath('//evil.example')).toBeNull();
    expect(safeNextPath('/\\evil.example')).toBeNull();
    expect(safeNextPath('profile')).toBeNull();
  });
});
