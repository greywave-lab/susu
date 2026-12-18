'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { bottomNavItems, isActive, type NavItem } from '@/components/layout/nav-items';

/**
 * The mobile tab bar: fixed to the bottom, icons with short labels, and the
 * create action raised in the centre. Hidden on wider screens.
 */
export function BottomNav({ items = bottomNavItems }: { items?: NavItem[] }) {
  const pathname = usePathname() ?? '/';
  return (
    <nav className="bottom-nav" aria-label="Primary">
      <ul>
        {items.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;
          const classes = ['bottom-nav-item'];
          if (active) classes.push('active');
          if (item.primary) classes.push('bottom-nav-create');
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={classes.join(' ')}
                aria-current={active ? 'page' : undefined}
              >
                <span className="bottom-nav-icon">
                  <Icon
                    size={item.primary ? 22 : 20}
                    strokeWidth={active ? 2.4 : 1.9}
                    aria-hidden
                  />
                </span>
                <span className="bottom-nav-label">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
