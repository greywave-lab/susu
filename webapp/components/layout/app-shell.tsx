'use client';

import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Bell, Wallet } from 'lucide-react';
import { BottomNav } from '@/components/layout/bottom-nav';
import { TopNav } from '@/components/layout/top-nav';
import { Logo } from '@/components/susu/shared';

/**
 * Page frame: header with the top nav (wide screens), page content, footer,
 * and the bottom tab bar (small screens).
 */
export function AppShell({ children }: { children: ReactNode }) {
  // Placeholder until feat/frontend-wallet-session wires in Freighter.
  const [connected, setConnected] = useState(false);
  return (
    <div className="app-frame">
      <header className="topbar">
        <Logo />
        <TopNav />
        <div className="top-actions">
          <button className="icon-button" aria-label="Notifications">
            <Bell size={18} />
            <i />
          </button>
          <button className="wallet-button" onClick={() => setConnected(!connected)}>
            <Wallet size={16} />
            <span>{connected ? 'G...8K2' : 'Connect wallet'}</span>
          </button>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <Logo />
        <span>Save together. Grow together.</span>
        <Link href="/groups">
          Your circles <ArrowUpRight size={14} />
        </Link>
      </footer>
      <BottomNav />
    </div>
  );
}
