import { Activity, Home, Plus, UserRound, Users, type LucideIcon } from 'lucide-react';

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** `exact`: only this path. `prefix`: this path and anything under it. */
  match: 'exact' | 'prefix';
  /** Paths under the prefix that belong to another item. */
  exclude?: string[];
  /** Shown as the raised centre action in the bottom bar. */
  primary?: boolean;
}

/** The mobile bottom bar: five tabs with the create action in the centre. */
export const bottomNavItems: NavItem[] = [
  { href: '/', label: 'Home', icon: Home, match: 'exact' },
  { href: '/groups', label: 'Circles', icon: Users, match: 'prefix', exclude: ['/groups/new'] },
  { href: '/groups/new', label: 'Create', icon: Plus, match: 'exact', primary: true },
  { href: '/activity', label: 'Activity', icon: Activity, match: 'prefix' },
  { href: '/profile', label: 'Profile', icon: UserRound, match: 'prefix' },
];

/** The top bar on wider screens. */
export const topNavItems: NavItem[] = [
  { href: '/', label: 'Home', icon: Home, match: 'exact' },
  { href: '/groups', label: 'My circles', icon: Users, match: 'prefix' },
  { href: '/activity', label: 'Activity', icon: Activity, match: 'prefix' },
  { href: '/profile', label: 'My profile', icon: UserRound, match: 'prefix' },
];

/** Whether `item` is the current page for `pathname`. */
export function isActive(pathname: string, item: NavItem): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (item.match === 'exact') return path === item.href;
  const under = (base: string) => path === base || path.startsWith(`${base}/`);
  if (item.exclude?.some(under)) return false;
  return under(item.href);
}
