'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { isActive, topNavItems, type NavItem } from '@/components/layout/nav-items';

/** Text links in the header. Hidden on small screens, where the bottom bar takes over. */
export function TopNav({ items = topNavItems }: { items?: NavItem[] }) {
  const pathname = usePathname() ?? '/';
  return (
    <nav className="desktop-nav" aria-label="Main navigation">
      {items.map((item) => {
        const active = isActive(pathname, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={active ? 'nav-link active' : 'nav-link'}
            aria-current={active ? 'page' : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
