import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BottomNav } from '@/components/layout/bottom-nav';

const pathname = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

beforeEach(() => {
  pathname.current = '/';
});

describe('BottomNav', () => {
  it('renders five labelled tabs inside the primary navigation', () => {
    render(<BottomNav />);

    const nav = screen.getByRole('navigation', { name: 'Primary' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Home',
      'Circles',
      'Create',
      'Activity',
      'Profile',
    ]);
  });

  it('links each tab to its route', () => {
    render(<BottomNav />);

    expect(screen.getByRole('link', { name: 'Circles' })).toHaveAttribute('href', '/groups');
    expect(screen.getByRole('link', { name: 'Create' })).toHaveAttribute('href', '/groups/new');
    expect(screen.getByRole('link', { name: 'Activity' })).toHaveAttribute('href', '/activity');
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('href', '/profile');
  });

  it('marks only the current tab as the active page', () => {
    pathname.current = '/groups/circle-01';
    render(<BottomNav />);

    const circles = screen.getByRole('link', { name: 'Circles' });
    expect(circles).toHaveAttribute('aria-current', 'page');
    expect(circles).toHaveClass('active');
    for (const label of ['Home', 'Create', 'Activity', 'Profile']) {
      const link = screen.getByRole('link', { name: label });
      expect(link).not.toHaveAttribute('aria-current');
      expect(link).not.toHaveClass('active');
    }
  });

  it('styles Create as the raised centre action', () => {
    render(<BottomNav />);

    expect(screen.getByRole('link', { name: 'Create' })).toHaveClass('bottom-nav-create');
  });

  it('uses the bottom-nav class that is only shown on small screens', () => {
    render(<BottomNav />);

    expect(screen.getByRole('navigation', { name: 'Primary' })).toHaveClass('bottom-nav');
  });
});
