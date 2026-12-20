import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/app-shell';
import { WalletProvider } from '@/components/providers/wallet-provider';

vi.mock('next/navigation', () => ({ usePathname: () => '/groups' }));

describe('AppShell', () => {
  it('renders the page between the header and both navigations', () => {
    render(
      <WalletProvider>
        <AppShell>
          <p>Page body</p>
        </AppShell>
      </WalletProvider>,
    );

    expect(screen.getByRole('main')).toHaveTextContent('Page body');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });
});
