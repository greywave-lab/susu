import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from '@/components/layout/app-shell';
import { fakeAuthService, fakeSigner } from '@/test/fixtures/session';
import { sessionWrapper } from '@/test/session-wrapper';

vi.mock('next/navigation', () => ({
  usePathname: () => '/groups',
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

function renderShell() {
  return render(
    <AppShell>
      <p>Page body</p>
    </AppShell>,
    { wrapper: sessionWrapper({ auth: fakeAuthService(), signer: fakeSigner() }) },
  );
}

describe('AppShell', () => {
  it('renders the page between the header and both navigations', () => {
    renderShell();

    expect(screen.getByRole('main')).toHaveTextContent('Page body');
    expect(screen.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
  });

  it('puts the header in a full-width sticky banner around the centred bar', () => {
    renderShell();

    const banner = screen.getByRole('banner');
    expect(banner).toHaveClass('site-header');
    expect(banner.querySelector('.topbar')).not.toBeNull();
  });

  it('gives the wallet button a name even when its text is hidden on phones', async () => {
    renderShell();

    expect(await screen.findByRole('button', { name: 'Connect wallet' })).toHaveAttribute(
      'aria-label',
      'Connect wallet',
    );
  });
});
