'use client';

import type { ReactNode } from 'react';
import { Bell, Wallet } from 'lucide-react';
import { BottomNav } from '@/components/layout/bottom-nav';
import { SiteFooter } from '@/components/layout/footer';
import { TopNav } from '@/components/layout/top-nav';
import { Logo } from '@/components/susu/shared';
import { shortenAddress, useWallet } from '@/components/providers/wallet-provider';

/**
 * Page frame: a sticky header with the top nav (wide screens), page content,
 * footer, and the bottom tab bar (small screens).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const wallet = useWallet();
  const label = wallet.isConnecting
    ? 'Connecting...'
    : wallet.address
      ? shortenAddress(wallet.address)
      : 'Connect wallet';
  return (
    <div className="app-frame">
      {/* Full-width and sticky, so it stays at the top while the page scrolls.
          The inner bar keeps the centred, max-width layout. */}
      <header className="site-header">
        <div className="topbar">
          <Logo />
          <TopNav />
          <div className="top-actions">
            <button className="icon-button" aria-label="Notifications">
              <Bell size={18} />
              <i />
            </button>
            <button
              className="wallet-button"
              disabled={wallet.isConnecting}
              onClick={() => (wallet.address ? wallet.disconnect() : wallet.connect())}
              title={wallet.error ?? undefined}
              // The text is hidden on phones, so name the button explicitly.
              aria-label={label}
            >
              <Wallet size={16} aria-hidden />
              <span>{label}</span>
            </button>
          </div>
        </div>
      </header>
      <main>{children}</main>
      <SiteFooter />
      <BottomNav />
    </div>
  );
}
