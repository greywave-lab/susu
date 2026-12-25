'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, ExternalLink, Users, Wallet } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useWallet } from '@/components/providers/wallet-provider';
import { ProfileEditor } from '@/components/susu/profile-editor';
import styles from '@/components/susu/profile.module.css';
import { stakeSummary } from '@/components/susu/screens/groups';
import { CopyAddress, PageNotice, SectionHeading, avatarFor } from '@/components/susu/shared';
import { EmptyState, ErrorState, LoadingState } from '@/components/susu/states';
import { useWalletOverview } from '@/hooks/use-circles';
import { useViewerAddress } from '@/hooks/use-viewer';
import { circleColor, circleTitle, statusLabel } from '@/lib/circles/view';
import type { UserProfile, WalletOverview } from '@/lib/domain/types';
import { shortAddress } from '@/lib/stellar/address';
import { contractUrl } from '@/lib/stellar/explorer';

/**
 * The wallet's track record. The counts come from the backend's mirror of
 * the contracts (`reputation`), so they're on-chain facts, not scores or
 * tiers. Only the locked stake is summed here, per token.
 */
export function walletStats(overview: WalletOverview) {
  const { reputation } = overview;
  return {
    cyclesCompleted: reputation.cyclesCompleted,
    missedPayments: reputation.missedPayments,
    contributionsMade: reputation.contributionsMade,
    payoutsReceived: reputation.payoutsReceived,
    joined: reputation.circlesJoined,
    completed: reputation.circlesCompleted,
    created: overview.createdCircles.length,
    stakeLocked: stakeSummary(overview.circles),
  };
}

export function ProfileScreen() {
  const wallet = useWallet();
  const viewer = useViewerAddress();
  const overview = useWalletOverview(viewer.address);
  // Edits show at once, without waiting to reload the overview.
  const [edited, setEdited] = useState<UserProfile | null>(null);
  const profile =
    edited && edited.walletAddress === viewer.address ? edited : (overview.data?.profile ?? null);

  return (
    <AppShell>
      <div className="page-wrap profile-page">
        <SectionHeading
          eyebrow="YOUR SUSU IDENTITY"
          title="My profile"
          description="Your wallet and your record, read from the circles’ contracts."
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
                {profile?.avatarUrl ? (
                  <img className={styles.avatarImage} src={profile.avatarUrl} alt="Your avatar" />
                ) : (
                  avatarFor(viewer.address).initials
                )}
                <span>•</span>
              </div>
              <div className="wallet-copy">
                <span className="eyebrow">
                  {viewer.isDemo ? 'SAMPLE WALLET' : 'CONNECTED WALLET'}
                </span>
                <h2>{profile?.displayName ?? shortAddress(viewer.address)}</h2>
                <CopyAddress address={viewer.address} label="Copy wallet address" />
              </div>
              <span className="wallet-live">
                <i />
                {viewer.isDemo ? 'Sample' : 'Connected'}
              </span>
            </section>
            {overview.status === 'loading' && <LoadingState label="Loading your record…" />}
            {overview.status === 'error' && <ErrorState message="We couldn't load your record." />}
            {!viewer.isDemo && <ProfileEditor walletAddress={viewer.address} onSaved={setEdited} />}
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
        {(
          [
            ['CYCLES COMPLETED', stats.cyclesCompleted],
            ['MISSED PAYMENTS', stats.missedPayments],
            ['CONTRIBUTIONS MADE', stats.contributionsMade],
            ['PAYOUTS RECEIVED', stats.payoutsReceived],
            ['CIRCLES JOINED', stats.joined],
            ['CIRCLES COMPLETED', stats.completed],
            ['CIRCLES CREATED', stats.created],
            ['STAKE LOCKED', stats.stakeLocked],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <span className="eyebrow">{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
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
      {overview.circles.length === 0 && <EmptyState message="You haven't joined a circle yet." />}
      <div className="profile-group-list">
        {overview.circles.map((circle) => (
          <Link href={`/groups/${circle.address}`} key={circle.address} className="profile-group">
            <span className={`group-symbol symbol-${circleColor(circle.address)}`}>
              <Users size={17} />
            </span>
            <span className="profile-group-copy">
              <strong>{circleTitle(circle)}</strong>
              <small>
                {statusLabel(circle)} · #{circle.membership.position + 1} in payout order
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
      <GroupContracts ids={overview.groupContractIds} />
    </>
  );
}

/** Every group contract the wallet is in or created, each linked to its page and the explorer. */
function GroupContracts({ ids }: { ids: string[] }) {
  return (
    <>
      <div className="profile-section-head">
        <div>
          <span className="eyebrow">ON-CHAIN</span>
          <h2>
            Your group contracts <span>{ids.length}</span>
          </h2>
        </div>
      </div>
      {ids.length === 0 ? (
        <EmptyState message="No group contracts yet." />
      ) : (
        <ul className={styles.contracts} aria-label="Your group contracts">
          {ids.map((id) => (
            <li className={styles.contract} key={id}>
              <code title={id}>{id}</code>
              <Link href={`/groups/${id}`} aria-label={`Open circle ${shortAddress(id)}`}>
                Circle <ChevronRight size={13} />
              </Link>
              <a
                href={contractUrl(id)}
                target="_blank"
                rel="noreferrer"
                aria-label={`View contract ${shortAddress(id)} on stellar.expert`}
              >
                Explorer <ExternalLink size={12} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
