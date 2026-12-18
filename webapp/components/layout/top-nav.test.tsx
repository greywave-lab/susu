import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { TopNav } from '@/components/layout/top-nav';

vi.mock('next/navigation', () => ({ usePathname: () => '/profile' }));

describe('TopNav', () => {
  it('renders text links and marks the current page', () => {
    render(<TopNav />);

    const profile = screen.getByRole('link', { name: 'My profile' });
    expect(profile).toHaveAttribute('aria-current', 'page');
    expect(profile).toHaveClass('nav-link', 'active');
    expect(screen.getByRole('link', { name: 'My circles' })).not.toHaveAttribute('aria-current');
  });

  it('uses the desktop-nav class that is hidden on small screens', () => {
    render(<TopNav />);

    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toHaveClass('desktop-nav');
  });
});
