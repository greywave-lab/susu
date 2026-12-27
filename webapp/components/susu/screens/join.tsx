'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Lock, ShieldCheck, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useServices } from '@/components/providers/services-provider';
import { useWallet } from '@/components/providers/wallet-provider';
import { AvatarStack, BackLink, PageNotice, TxSheet } from '@/components/susu/shared';
import { ErrorState, InvalidCircleState, LoadingState } from '@/components/susu/states';
import { useCircle, useInvites } from '@/hooks/use-circles';
import { useLiveVersion } from '@/hooks/use-live-events';
import { useViewerAddress } from '@/hooks/use-viewer';
import { who } from '@/lib/activity';
import { circleActions } from '@/lib/circles/rules';
import {
  circleColor,
  circleSubtitle,
  circleTitle,
  contributionLabel,
  rotation,
  statusDetail,
  statusLabel,
} from '@/lib/circles/view';
import { waitForTransaction } from '@/lib/contracts/wait-for-indexer';
import { formatCadence, formatDateTime, formatDuration } from '@/lib/format';
import { useLocalTimeZone } from '@/lib/hooks/use-local-timezone';
import { memberPerson, profilesOf } from '@/lib/people';
import { isContractAddress } from '@/lib/stellar/address';

/** The invite page. An invalid address in the URL is caught before any API call. */
export function JoinGroupScreen({ id }: { id: string }) {
  if (!isContractAddress(id)) {
    return (
      <AppShell>
        <InvalidCircleState />
      </AppShell>
    );
  }
  return <JoinGroup id={id} />;
}

function JoinGroup({ id }: { id: string }) {
  const { contracts, activity } = useServices();
  const wallet = useWallet();
  const viewer = useViewerAddress();
  const timeZone = useLocalTimeZone();
  const [version, setVersion] = useState(0);
  // Spots fill up and invites arrive while the page is open.
  const live = useLiveVersion([id]);
  const refresh = `${version}:${live}`;
  const [confirming, setConfirming] = useState(false);
  const [joined, setJoined] = useState(false);
  const circle = useCircle(id, refresh);
  const group = circle.data ?? null;
  const invites = useInvites(id, group?.inviteOnly ?? false, refresh);

  if (circle.status === 'loading') {
    return (
      <AppShell>
        <LoadingState label="Loading invite…" />
      </AppShell>
    );
  }
  if (circle.status === 'error' || !group) {
    return (
      <AppShell>
        <ErrorState message="We couldn't find that circle." />
      </AppShell>
    );
  }

  const invited =
    !!viewer.address && (invites.data ?? []).some((i) => i.walletAddress === viewer.address);
  const join = circleActions(
    group,
    { address: viewer.address, invited, paidCurrentCycle: false },
    new Date(),
  ).join;
  const contribution = contributionLabel(group);
  const spots = group.maxMembers - group.memberCount;
  const position = group.memberCount + 1;

  return (
    <AppShell>
      <div className="page-wrap join-page">
        <BackLink href="/groups" />
        <span className="eyebrow">{group.inviteOnly ? 'INVITE-ONLY CIRCLE' : 'OPEN CIRCLE'}</span>
        <h1>Join this circle</h1>
        <p className="join-description">These are the terms the contract holds every member to.</p>
        <div className="join-summary">
          <div className="join-summary-header">
            <div className={`group-symbol symbol-${circleColor(group.address)}`}>
              <Users size={18} />
            </div>
            <div>
              <h2>{circleTitle(group)}</h2>
              <p>
                {circleSubtitle(group)} · created by{' '}
                {who(group.initiatorAddress, viewer.address, profilesOf(group))}
              </p>
            </div>
            <span className={`status-pill status-${group.status}`} title={statusDetail(group)}>
              {statusLabel(group)}
            </span>
          </div>
          <div className="join-summary-stats">
            <div>
              <span className="eyebrow">CONTRIBUTION</span>
              <strong>{contribution}</strong>
              <small>per cycle</small>
            </div>
            <div>
              <span className="eyebrow">CYCLE LENGTH</span>
              <strong>{formatCadence(group.cycleDuration)}</strong>
              <small>Every {formatDuration(group.cycleDuration)}</small>
            </div>
            <div>
              <span className="eyebrow">MEMBERS</span>
              <strong>
                {group.memberCount} <small>/ {group.maxMembers}</small>
              </strong>
              <small>
                {spots > 0 ? `${spots} ${spots === 1 ? 'spot' : 'spots'} left` : 'Full'}
              </small>
            </div>
          </div>
          <div className="join-avatar-line">
            <AvatarStack people={rotation(group).map(memberPerson)} count={group.memberCount} />
            <span>
              {group.status === 'forming' && spots > 0 ? (
                <>
                  You&apos;d be <b>#{position}</b> in the payout order (sign-up order), paid in
                  cycle {position}.
                </>
              ) : (
                <>
                  <b>{group.memberCount} members</b> in this circle.
                </>
              )}
            </span>
          </div>
          {group.firstDue && group.status === 'forming' && (
            <p className="card-note">
              First contributions due {formatDateTime(group.firstDue, timeZone)}. If the circle
              isn&apos;t full by then, anyone can start it with the members it has.
            </p>
          )}
        </div>
        <div className="join-stake">
          <div>
            <ShieldCheck size={18} />
            <span>
              <strong>Joining locks a stake of {contribution}</strong>
              <small>
                It covers a payment you miss, and whatever is left is refunded when the circle
                completes.
              </small>
            </span>
          </div>
        </div>
        {join.allowed ? (
          <button
            className="primary-button full join-confirm"
            onClick={() => setConfirming(true)}
            disabled={joined}
          >
            {joined ? 'Joined' : 'Confirm & join'} <ArrowRight size={17} />
          </button>
        ) : (
          <>
            <p className="action-blocked join-blocked">
              <Lock size={14} /> {join.reason}
            </p>
            {!viewer.address && (
              <button
                className="primary-button full join-confirm"
                onClick={() => void wallet.connect()}
              >
                Connect wallet
              </button>
            )}
            <Link className="text-link" href={`/groups/${group.address}`}>
              View the circle <ArrowRight size={15} />
            </Link>
          </>
        )}
        <p className="join-disclaimer">
          Joining is a wallet transaction. You can leave and get your stake back until the circle
          starts.
        </p>
        {viewer.isDemo && (
          <PageNotice text="Viewing as a sample wallet. Connect your own wallet to join." />
        )}
      </div>
      <TxSheet
        open={confirming}
        eyebrow={circleTitle(group).toUpperCase()}
        title="Join and lock your stake"
        amount={contribution}
        note="Locks one contribution as your stake: it covers a payment you miss, and is refunded when the circle completes."
        confirmLabel="Join circle"
        onConfirm={async (options) => {
          const result = await contracts.joinCircle(group.address, options);
          setJoined(true);
          return result;
        }}
        waitForIndexer={async (result) => {
          const synced = await waitForTransaction(
            () => activity.listCircleActivity(group.address, 20),
            result.hash,
          );
          setVersion((v) => v + 1);
          return synced;
        }}
        onClose={() => setConfirming(false)}
        onDone={() => setVersion((v) => v + 1)}
      />
    </AppShell>
  );
}
