'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, Coins, Gift, Users, Wallet } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useWallet } from '@/components/providers/wallet-provider';
import { GroupCard, PageNotice, SectionHeading } from '@/components/susu/shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/susu/states';
import { useCircles, useWalletOverview } from '@/hooks/use-circles';
import { useLiveVersion } from '@/hooks/use-live-events';
import { useViewerAddress } from '@/hooks/use-viewer';
import { tokenSymbol } from '@/lib/circles/view';
import type { CircleMembership } from '@/lib/domain/types';
import { formatAmount, twoDigits } from '@/lib/format';
import { circleAddressFrom } from '@/lib/stellar/address';

/** Locked stakes, summed per token: "50 XLM · 100 USDC". */
export function stakeSummary(circles: CircleMembership[]): string {
  const totals = new Map<string, bigint>();
  for (const circle of circles) {
    const symbol = tokenSymbol(circle);
    totals.set(symbol, (totals.get(symbol) ?? 0n) + BigInt(circle.membership.stake));
  }
  const parts = [...totals]
    .filter(([, total]) => total > 0n)
    .map(([symbol, total]) => formatAmount(total.toString(), symbol));
  return parts.length ? parts.join(' · ') : 'None';
}

/** Whether the wallet receives the current cycle's pot: cycle n pays position n - 1. */
export function isYourTurn(circle: CircleMembership): boolean {
  return circle.status === 'active' && circle.membership.position === circle.currentCycle - 1;
}

export function GroupsScreen() {
  const router = useRouter();
  const wallet = useWallet();
  const viewer = useViewerAddress();
  // Any circle changing on-chain may move it in or out of these lists.
  const live = useLiveVersion();
  const overview = useWalletOverview(viewer.address, live);
  const browse = useCircles(live);
  const [joinInput, setJoinInput] = useState('');
  const joinAddress = circleAddressFrom(joinInput);
  const joinError =
    joinInput.trim() && !joinAddress ? 'That isn’t a circle address (C…) or invite link.' : null;

  const mine = overview.data?.circles ?? [];
  const mineSet = new Set(mine.map((c) => c.address));
  const open = (browse.data ?? []).filter(
    (c) => c.status === 'forming' && c.memberCount < c.maxMembers && !mineSet.has(c.address),
  );
  const activeCount = mine.filter((c) => c.status === 'active').length;

  return (
    <AppShell>
      <div className="page-wrap">
        <SectionHeading
          eyebrow="YOUR COMMUNITY"
          title="My circles"
          description="Circles you belong to, and open circles you can join."
          action={
            <Link href="/groups/new" className="primary-button">
              <span className="button-icon">
                <span>+</span>
              </span>
              Create a circle
            </Link>
          }
        />
        {viewer.isDemo && (
          <PageNotice text="Showing a sample wallet’s circles. Connect a wallet to see your own." />
        )}
        {!viewer.address ? (
          <div className="connect-prompt">
            <Wallet size={19} />
            <p>Connect a wallet to see the circles you belong to.</p>
            <button className="primary-button" onClick={() => void wallet.connect()}>
              Connect wallet
            </button>
          </div>
        ) : (
          <>
            <div className="summary-strip">
              <div className="summary-item">
                <span className="summary-icon indigo-soft">
                  <Users size={17} />
                </span>
                <span>
                  <small>Your circles</small>
                  <strong>{twoDigits(mine.length)}</strong>
                </span>
              </div>
              <div className="summary-divider" />
              <div className="summary-item">
                <span className="summary-icon terra-soft">
                  <Coins size={17} />
                </span>
                <span>
                  <small>Stake locked</small>
                  <strong>{stakeSummary(mine)}</strong>
                </span>
              </div>
              <div className="summary-divider" />
              <div className="summary-item">
                <span className="summary-icon gold-soft">
                  <Gift size={17} />
                </span>
                <span>
                  <small>Active now</small>
                  <strong>{twoDigits(activeCount)}</strong>
                </span>
              </div>
            </div>
            <div className="list-heading">
              <div>
                <h2>
                  Your circles <span>{mine.length}</span>
                </h2>
              </div>
            </div>
            {overview.status === 'loading' && <LoadingState label="Loading your circles…" />}
            {overview.status === 'error' && <ErrorState message="We couldn't load your circles." />}
            {overview.status === 'success' && mine.length === 0 && (
              <EmptyState message="You haven't joined a circle yet." />
            )}
            {mine.length > 0 && (
              <div className="group-grid">
                {mine.map((circle) => (
                  <GroupCard
                    key={circle.address}
                    circle={circle}
                    badge={isYourTurn(circle) ? 'Your turn' : undefined}
                  />
                ))}
              </div>
            )}
          </>
        )}
        <div className="list-heading">
          <div>
            <h2>
              Open circles <span>{open.length}</span>
            </h2>
            <p>Forming now and open to anyone. Joining locks a stake of one contribution.</p>
          </div>
        </div>
        {browse.status === 'loading' && <LoadingState label="Loading open circles…" />}
        {browse.status === 'error' && <ErrorState message="We couldn't load open circles." />}
        {browse.status === 'success' && open.length === 0 && (
          <EmptyState message="No open circles right now." />
        )}
        {open.length > 0 && (
          <div className="group-grid">
            {open.map((circle) => (
              <GroupCard key={circle.address} circle={circle} />
            ))}
          </div>
        )}
        <div className="join-strip">
          <div className="join-copy">
            <div className="join-symbol">
              <Users size={19} />
            </div>
            <div>
              <h3>Have an invite?</h3>
              <p>Paste the circle&apos;s address or invite link.</p>
            </div>
          </div>
          <form
            className="join-input"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (joinAddress) router.push(`/groups/${joinAddress}/join`);
            }}
          >
            <input
              aria-label="Circle address or invite link"
              aria-invalid={!!joinError}
              placeholder="Circle address (C…) or invite link"
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value)}
            />
            <button type="submit" className="join-submit" disabled={!joinAddress}>
              Join <ArrowRight size={15} />
            </button>
          </form>
          {joinError && (
            <p className="form-error" role="alert">
              {joinError}
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
