'use client';

import Link from 'next/link';
import { ArrowRight, ChevronRight, ShieldCheck, Users, Wallet } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useWallet } from '@/components/providers/wallet-provider';
import { stakeSummary } from '@/components/susu/screens/groups';
import { CopyAddress, PageNotice, SectionHeading, avatarFor } from '@/components/susu/shared';
import { ErrorState, LoadingState } from '@/components/susu/states';
import { useWalletOverview } from '@/hooks/use-circles';
import { useViewerAddress } from '@/hooks/use-viewer';
import { circleColor, circleTitle, statusLabel } from '@/lib/circles/view';
import type { WalletOverview } from '@/lib/domain/types';
import { shortAddress } from '@/lib/stellar/address';

/** Track record from on-chain state only: no scores or tiers the contracts don't keep. */
export function walletStats(overview: WalletOverview) {
  const circles = overview.circles;
  return {
    joined: circles.length,
    created: overview.createdCircles.length,
    completed: circles.filter((c) => c.status === 'completed').length,
    payoutsReceived: circles.filter((c) => c.membership.paidOut).length,
    missedPayments: circles.reduce((sum, c) => sum + c.membership.missedCount, 0),
    stakeLocked: stakeSummary(circles),
  };
}

export function ProfileScreen() {
  const wallet = useWallet();
  const viewer = useViewerAddress();
  const overview = useWalletOverview(viewer.address);

  return (
    <AppShell>
      <div className="page-wrap profile-page">
        <SectionHeading
          eyebrow="YOUR SUSU IDENTITY"
          title="My profile"
          description="Your wallet and your record, straight from the chain."
        />
        {!viewer.address ? (
          <div className="connect-prompt">
            <Wallet size={19} />
            <p>Connect a wallet to see your circles and record.</p>
            <button className="primary-button" onClick={() => void wallet.connect()}>
              Connect wallet
            </button>
          </div>
        ) : (
          <>
            {viewer.isDemo && (
              <PageNotice text="Showing a sample wallet. Connect yours to see your own record." />
            )}
            <section className="profile-wallet">
              <div className="profile-avatar">
                {avatarFor(viewer.address).initials}
                <span>•</span>
              </div>
              <div className="wallet-copy">
                <span className="eyebrow">
                  {viewer.isDemo ? 'SAMPLE WALLET' : 'CONNECTED WALLET'}
                </span>
                <h2>{overview.data?.profile?.displayName ?? shortAddress(viewer.address)}</h2>
                <CopyAddress address={viewer.address} label="Copy wallet address" />
              </div>
              <span className="wallet-live">
                <i />
                {viewer.isDemo ? 'Sample' : 'Connected'}
              </span>
            </section>
            {overview.status === 'loading' && <LoadingState label="Loading your record…" />}
            {overview.status === 'error' && <ErrorState message="We couldn't load your record." />}
            {overview.data && <Record overview={overview.data} viewer={viewer.address} />}
          </>
        )}
      </div>
    </AppShell>
  );
}

function Record({ overview, viewer }: { overview: WalletOverview; viewer: string }) {
  const stats = walletStats(overview);
  return (
    <>
      <section className="record-grid" aria-label="Your on-chain record">
        <div>
          <span className="eyebrow">CIRCLES JOINED</span>
          <strong>{stats.joined}</strong>
        </div>
        <div>
          <span className="eyebrow">CIRCLES CREATED</span>
          <strong>{stats.created}</strong>
        </div>
        <div>
          <span className="eyebrow">PAYOUTS RECEIVED</span>
          <strong>{stats.payoutsReceived}</strong>
        </div>
        <div>
          <span className="eyebrow">MISSED PAYMENTS</span>
          <strong>{stats.missedPayments}</strong>
        </div>
        <div>
          <span className="eyebrow">STAKE LOCKED</span>
          <strong>{stats.stakeLocked}</strong>
        </div>
        <div>
          <span className="eyebrow">CIRCLES COMPLETED</span>
          <strong>{stats.completed}</strong>
        </div>
      </section>
      <div className="profile-section-head">
        <div>
          <span className="eyebrow">YOUR COMMITMENTS</span>
          <h2>
            Circles you&apos;re in <span>{overview.circles.length}</span>
          </h2>
        </div>
        <Link className="text-link" href="/groups">
          View all <ArrowRight size={15} />
        </Link>
      </div>
      <div className="profile-group-list">
        {overview.circles.map((circle) => (
          <Link href={`/groups/${circle.address}`} key={circle.address} className="profile-group">
            <span className={`group-symbol symbol-${circleColor(circle.address)}`}>
              <Users size={17} />
            </span>
            <span className="profile-group-copy">
              <strong>{circleTitle(circle)}</strong>
              <small>
                #{circle.membership.position + 1} in payout order · {statusLabel(circle)}
                {circle.initiatorAddress === viewer && ' · you created it'}
              </small>
            </span>
            <span
              className={`profile-tier ${circle.membership.paidOut ? 'tier-silver' : 'tier-bronze'}`}
            >
              {circle.membership.paidOut ? 'Paid out' : 'Waiting'}
            </span>
            <ChevronRight size={16} />
          </Link>
        ))}
      </div>
      <div className="profile-note">
        <ShieldCheck size={17} />
        <span>
          Everything here is read from the circles&apos; contracts: payouts, missed payments (each
          covered from your stake) and the stake still locked.
        </span>
      </div>
    </>
  );
}
