import { describe, expect, it } from 'vitest';
import { bottomNavItems, isActive, topNavItems, type NavItem } from '@/components/layout/nav-items';

const item = (href: string) => bottomNavItems.find((i) => i.href === href) as NavItem;

describe('isActive', () => {
  it('matches Home only on the root path', () => {
    expect(isActive('/', item('/'))).toBe(true);
    expect(isActive('/groups', item('/'))).toBe(false);
  });

  it('matches Circles on the list and on a circle, but not on Create', () => {
    expect(isActive('/groups', item('/groups'))).toBe(true);
    expect(isActive('/groups/circle-01', item('/groups'))).toBe(true);
    expect(isActive('/groups/circle-01/join', item('/groups'))).toBe(true);
    expect(isActive('/groups/new', item('/groups'))).toBe(false);
  });

  it('matches Create only on /groups/new', () => {
    expect(isActive('/groups/new', item('/groups/new'))).toBe(true);
    expect(isActive('/groups', item('/groups/new'))).toBe(false);
  });

  it('ignores a trailing slash', () => {
    expect(isActive('/profile/', item('/profile'))).toBe(true);
  });

  it('does not match paths that only share a prefix', () => {
    expect(isActive('/profiles', item('/profile'))).toBe(false);
  });
});

describe('nav items', () => {
  it('gives the bottom bar five tabs with Create in the centre', () => {
    expect(bottomNavItems.map((i) => i.label)).toEqual([
      'Home',
      'Circles',
      'Create',
      'Activity',
      'Profile',
    ]);
    expect(bottomNavItems[2].primary).toBe(true);
  });

  it('uses a person icon for Profile, not the home icon', () => {
    const profile = item('/profile');
    expect(profile.icon).not.toBe(item('/').icon);
  });

  it('links the top bar to home, circles, activity and profile', () => {
    expect(topNavItems.map((i) => i.href)).toEqual(['/', '/groups', '/activity', '/profile']);
  });
});
