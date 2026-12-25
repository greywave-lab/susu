'use client';

import { Suspense, type ReactNode } from 'react';
import { BottomNav } from '@/components/layout/bottom-nav';
import { SiteFooter } from '@/components/layout/footer';
import { SessionButton } from '@/components/layout/session-button';
import { SignInPrompt } from '@/components/layout/sign-in-prompt';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { TopNav } from '@/components/layout/top-nav';
import { Logo } from '@/components/susu/shared';

/**
 * Page frame: a sticky header with the top nav (wide screens), page content,
 * footer, and the bottom tab bar (small screens). Needs <WalletProvider> and
 * <SessionProvider> above it.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-frame">
      {/* Full-width and sticky, so it stays at the top while the page scrolls.
          The inner bar keeps the centred, max-width layout. */}
      <header className="site-header">
        <div className="topbar">
          <Logo />
          <TopNav />
          <div className="top-actions">
            <ThemeToggle />
            <SessionButton />
          </div>
        </div>
      </header>
      <main>
        {/* Reads the URL's query string, so it needs its own Suspense boundary
            to keep pages statically rendered. */}
        <Suspense fallback={null}>
          <SignInPrompt />
        </Suspense>
        {children}
      </main>
      <SiteFooter />
      <BottomNav />
    </div>
  );
}
