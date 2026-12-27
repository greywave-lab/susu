'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Clock3, Link2, Lock, Users } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { useServices } from '@/components/providers/services-provider';
import { ActivityFeed } from '@/components/susu/activity-feed';
import {
  Avatar,
  AvatarContent,
  BackLink,
  CopyAddress,
  MembersList,
  PageNotice,
  TxSheet,
  deadlineLabel,
} from '@/components/susu/shared';
import { EmptyState, ErrorState, InvalidCircleState, LoadingState } from '@/components/susu/states';
import { useAsync } from '@/hooks/use-async';
import { useCircle, useInvites } from '@/hooks/use-circles';
import { useLiveVersion } from '@/hooks/use-live-events';
import { useViewerAddress } from '@/hooks/use-viewer';
import { describeEvent, hasContributed, who } from '@/lib/activity';
import { circleActions, currentCycle, type ActionName } from '@/lib/circles/rules';
import {
  circleColor,
  circleTitle,
  contributionLabel,
  nextRecipient,
  potLabel,
  rotation,
  statusDetail,
  statusLabel,
  tokenSymbol,
} from '@/lib/circles/view';
import type { GroupDetail, Invite } from '@/lib/domain/types';
import { waitForTransaction } from '@/lib/contracts/wait-for-indexer';
import { formatCadence, formatDate, formatDateTime } from '@/lib/format';
import { useLocalTimeZone } from '@/lib/hooks/use-local-timezone';
import { personLabel, personName, profilesOf } from '@/lib/people';
import { isContractAddress, shortAddress } from '@/lib/stellar/address';
import { MAX_INVITES_PER_CALL, parseInviteList } from '@/lib/validation/rules';
import type { TransactionResult, TxOptions } from '@/services/contracts/susu-contract-service';

interface PendingTx {
  title: string;
  amount?: string;
  note: string;
  confirmLabel: string;
  run: (options: TxOptions) => Promise<TransactionResult>;
}

const ACTION_ORDER: Exclude<ActionName, 'invite'>[] = [
  'contribute',
  'advance',
  'start',
  'join',
  'leave',
];

/** A circle's page. An invalid address in the URL is caught before any API call. */
export function GroupDetailScreen({ id }: { id: string }) {
  if (!isContractAddress(id)) {
    return (
      <AppShell>
        <InvalidCircleState />
      </AppShell>
    );
  }
  return <GroupDetail id={id} />;
}

function GroupDetail({ id }: { id: string }) {
  const { contracts, activity: activityService } = useServices();
  const viewer = useViewerAddress();
  const timeZone = useLocalTimeZone();
  // Reload (in the background) after our own transactions and on live updates.
  const [version, setVersion] = useState(0);
  const live = useLiveVersion([id]);
  const refresh = `${version}:${live}`;
  const [pending, setPending] = useState<PendingTx | null>(null);
  const circle = useCircle(id, refresh);
  const group = circle.data ?? null;
  const activity = useAsync(
    () => activityService.listCircleActivity(id),
    [activityService, id],
    refresh,
  );
  const invites = useInvites(id, group?.inviteOnly ?? false, refresh);

  if (circle.status === 'loading') {
    return (
      <AppShell>
        <LoadingState label="Loading circle…" />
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

  const now = new Date();
  const events = activity.data ?? [];
  const inviteList = invites.data ?? [];
  const cycle = currentCycle(group);
  const actions = circleActions(
    group,
    {
      address: viewer.address,
      invited: !!viewer.address && inviteList.some((i) => i.walletAddress === viewer.address),
      paidCurrentCycle: cycle ? hasContributed(events, viewer.address, cycle.number) : false,
    },
    now,
  );
  const symbol = tokenSymbol(group);
  const contribution = contributionLabel(group);
  const recipient = nextRecipient(group);
  const members = rotation(group);
  const profiles = profilesOf(group);
  const recipientName = recipient
    ? personName(recipient, profiles.get(recipient), viewer.address)
    : null;

  const txFor = (action: Exclude<ActionName, 'invite'>): PendingTx => {
    switch (action) {
      case 'join':
        return {
          title: 'Join and lock your stake',
          amount: contribution,
          note: 'Joining locks one contribution as your stake. It covers a payment you miss, and is refunded when the circle completes.',
          confirmLabel: 'Join circle',
          run: (options) => contracts.joinCircle(group.address, options),
        };
      case 'leave':
        return {
          title: 'Leave this circle',
          amount: contribution,
          note: 'You can leave until the circle starts. Your stake is refunded and everyone after you moves up one place.',
          confirmLabel: 'Leave and refund my stake',
          run: (options) => contracts.leaveCircle(group.address, options),
        };
      case 'start':
        return {
          title: 'Start the circle',
          note: `Starts with the ${group.memberCount} current members, so it runs ${group.memberCount} cycles. Cycle 1 opens now${group.firstDue && new Date(group.firstDue) > now ? `, due ${formatDateTime(group.firstDue, timeZone)}` : ''}.`,
          confirmLabel: 'Start now',
          run: (options) => contracts.startCircle(group.address, options),
        };
      case 'contribute':
        return {
          title: `Pay cycle ${cycle?.number ?? ''}`,
          amount: contribution,
          note: `Held by the contract until the cycle settles, then paid to ${recipient ? who(recipient, viewer.address, profiles) : 'this cycle’s recipient'}.`,
          confirmLabel: 'Confirm contribution',
          run: (options) => contracts.contribute(group.address, options),
        };
      case 'advance':
        return {
          title: `Settle cycle ${cycle?.number ?? ''}`,
          amount: potLabel(group),
          note: 'Pays the pot to this cycle’s recipient. Anyone who didn’t pay has it covered from their stake. Then the next cycle opens, or the circle completes and refunds stakes.',
          confirmLabel: 'Settle cycle',
          run: (options) => contracts.advanceCycle(group.address, options),
        };
    }
  };

  const available = ACTION_ORDER.filter((name) => actions[name].allowed);
  const blocked = ACTION_ORDER.filter((name) => {
    const state = actions[name];
    if (state.allowed) return false;
    // Only explain actions that matter to this viewer at this stage.
    if (name === 'join') return group.status === 'forming';
    if (name === 'contribute') return group.status === 'active';
    if (name === 'start') return group.status === 'forming';
    return false;
  });

  return (
    <AppShell>
      <div className="page-wrap detail-page">
        <BackLink />
        <div className="detail-title-row">
          <div>
            <div className="detail-kicker">
              <span className={`group-symbol symbol-${circleColor(group.address)}`}>
                <Users size={16} />
              </span>
              <span className={`status-pill status-${group.status}`}>{statusLabel(group)}</span>
              <span>
                {statusDetail(group)}
                {group.inviteOnly && ' · Invite-only'}
              </span>
            </div>
            <h1>{circleTitle(group)}</h1>
            <p className="detail-subtitle">
              Stake {contribution} each · created by{' '}
              {who(group.initiatorAddress, viewer.address, profiles)} on{' '}
              {formatDate(group.createdAt)}
            </p>
            <CopyAddress address={group.address} label="Copy circle address" />
          </div>
          {group.status === 'forming' && (
            <button
              className="quiet-button"
              onClick={() =>
                void navigator.clipboard
                  ?.writeText(`${window.location.origin}/groups/${group.address}/join`)
                  .catch(() => {})
              }
            >
              <Link2 size={16} />
              Copy invite link
            </button>
          )}
        </div>
        {viewer.isDemo && (
          <PageNotice text="Viewing as a sample wallet. Connect your own wallet to sign transactions." />
        )}
        <div className="detail-grid">
          <section className="rotation-card">
            <div className="card-eyebrow-row">
              <span className="eyebrow">THE ROTATION · SIGN-UP ORDER</span>
              <span className="cycle-pill">
                <span />
                {group.status === 'active'
                  ? `CYCLE ${group.currentCycle} OF ${group.memberCount}`
                  : statusLabel(group).toUpperCase()}
              </span>
            </div>
            <div className="rotation-stage">
              <div className="wheel-ring wheel-outer" />
              <div className="wheel-ring wheel-inner" />
              <div className="wheel-center">
                <span className="center-caption">
                  {group.status === 'active'
                    ? 'THIS CYCLE'
                    : group.status === 'forming'
                      ? 'FIRST IN LINE'
                      : 'ALL PAID'}
                </span>
                {recipient ? (
                  <>
                    <div className="recipient-avatar">
                      <AvatarContent address={recipient} profile={profiles.get(recipient)} />
                      <i />
                    </div>
                    <strong title={personLabel(recipient, profiles.get(recipient), viewer.address)}>
                      {recipientName?.name}
                    </strong>
                    {recipientName?.address && (
                      <span className="recipient-sub recipient-address">
                        {recipientName.address}
                      </span>
                    )}
                    <span className="recipient-sub">
                      {group.status === 'active' ? 'receives the pot' : 'is paid in cycle 1'}
                    </span>
                  </>
                ) : (
                  <strong>Completed</strong>
                )}
              </div>
              {members.map((member, i) => {
                const angle = -90 + (360 / members.length) * i;
                const rad = (angle * Math.PI) / 180;
                const x = 50 + 42 * Math.cos(rad);
                const y = 50 + 42 * Math.sin(rad);
                const label = personName(member.walletAddress, member.profile, viewer.address);
                return (
                  <div
                    key={member.walletAddress}
                    className={`wheel-member ${member.walletAddress === recipient ? 'is-recipient' : ''}`}
                    style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * -0.65}s` }}
                  >
                    <Avatar address={member.walletAddress} profile={member.profile} />
                    <small
                      title={personLabel(member.walletAddress, member.profile, viewer.address)}
                    >
                      {label.name}
                    </small>
                  </div>
                );
              })}
            </div>
            <div className="wheel-legend">
              <span>
                <i className="legend-gold" />
                {group.status === 'active' ? 'This cycle’s recipient' : 'First recipient'}
              </span>
              <span>
                <i className="legend-slate" />
                Members
              </span>
            </div>
            <div className="rotation-footer">
              <div>
                <span className="eyebrow">
                  {group.status === 'forming' ? 'POT WHEN FULL' : 'POT PER CYCLE'}
                </span>
                <strong>{potLabel(group)}</strong>
              </div>
              <div className="rotation-footer-rule" />
              <div>
                <span className="eyebrow">
                  {group.status === 'active' ? 'CYCLE DEADLINE' : 'SCHEDULE'}
                </span>
                <strong>
                  <Clock3 size={15} />
                  {deadlineLabel(group, now, timeZone)}
                </strong>
              </div>
            </div>
          </section>
          <section className="contribution-card">
            <div className="contribution-card-head">
              <span className="eyebrow">
                {cycle ? `CYCLE ${cycle.number} · CONTRIBUTION` : 'CONTRIBUTION PER CYCLE'}
              </span>
              <div className="contribution-amount">
                <strong>{contribution.replace(` ${symbol}`, '')}</strong>
                <span>{symbol}</span>
              </div>
              <span className="cadence-label usd-equivalent">
                {formatCadence(group.cycleDuration)}
              </span>
            </div>
            {cycle ? (
              <>
                <div className="progress-label">
                  <span>Contributions received</span>
                  <strong>
                    {cycle.contributions} / {group.memberCount}
                  </strong>
                </div>
                <div className="progress-track">
                  <div
                    style={{
                      width: `${Math.round((cycle.contributions / group.memberCount) * 100)}%`,
                    }}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="progress-label">
                  <span>{group.status === 'forming' ? 'Members joined' : 'Cycles completed'}</span>
                  <strong>
                    {group.status === 'forming'
                      ? `${group.memberCount} / ${group.maxMembers}`
                      : `${group.memberCount} / ${group.memberCount}`}
                  </strong>
                </div>
                <div className="progress-track">
                  <div
                    style={{
                      width: `${group.status === 'forming' ? Math.round((group.memberCount / group.maxMembers) * 100) : 100}%`,
                    }}
                  />
                </div>
                {group.status === 'forming' && (
                  <p className="card-note">
                    {group.firstDue
                      ? `First contributions due ${formatDateTime(group.firstDue, timeZone)}. Starts when full, when the creator starts it, or by anyone once that date passes.`
                      : 'Starts when full, or when the creator starts it with at least 2 members.'}
                  </p>
                )}
              </>
            )}
            <div className="action-list">
              {available.map((name) => (
                <button
                  key={name}
                  className={name === available[0] ? 'primary-button full' : 'quiet-button full'}
                  onClick={() => setPending(txFor(name))}
                >
                  {ACTION_LABEL[name](contribution)}
                  <ArrowRight size={16} />
                </button>
              ))}
              {blocked.map((name) => {
                const state = actions[name];
                return state.allowed ? null : (
                  <p key={name} className="action-blocked">
                    <Lock size={14} /> {state.reason}
                  </p>
                );
              })}
              {available.length === 0 && blocked.length === 0 && (
                <p className="action-blocked">
                  {group.status === 'completed'
                    ? 'This circle is complete. Every member was paid out and stakes refunded.'
                    : 'Nothing to do here right now.'}
                </p>
              )}
            </div>
          </section>
        </div>
        <section className="activity-section">
          <div className="activity-heading">
            <div>
              <span className="eyebrow">PAYOUT ORDER</span>
              <h2>Members</h2>
            </div>
          </div>
          <MembersList circle={group} viewer={viewer.address} />
        </section>
        {group.inviteOnly && (
          <InvitesPanel
            group={group}
            invites={inviteList}
            canManage={actions.invite.allowed}
            onInvite={(addresses) =>
              setPending({
                title: `Invite ${addresses.length} ${addresses.length === 1 ? 'wallet' : 'wallets'}`,
                note: `Lets ${addresses.map(shortAddress).join(', ')} join. Invites are public on-chain.`,
                confirmLabel: 'Send invites',
                run: (options) => contracts.inviteMembers(group.address, addresses, options),
              })
            }
            onRevoke={(address) =>
              setPending({
                title: 'Revoke invite',
                note: `${shortAddress(address)} will no longer be able to join. It doesn’t remove anyone who already joined.`,
                confirmLabel: 'Revoke invite',
                run: (options) => contracts.revokeInvite(group.address, address, options),
              })
            }
          />
        )}
        <section className="activity-section">
          <div className="activity-heading">
            <div>
              <span className="eyebrow">THE CIRCLE, IN MOTION</span>
              <h2>Recent activity</h2>
            </div>
          </div>
          {activity.status === 'success' && events.length === 0 ? (
            <EmptyState message="No activity yet." />
          ) : activity.status === 'success' ? (
            <ActivityFeed
              entries={events.map((e) =>
                describeEvent(e, { symbol, viewer: viewer.address, profiles, timeZone }),
              )}
            />
          ) : activity.status === 'error' ? (
            <ErrorState message="We couldn't load activity." />
          ) : (
            <LoadingState label="Loading activity…" />
          )}
          <Link className="activity-more" href="/activity">
            View all activity <ArrowRight size={15} />
          </Link>
        </section>
      </div>
      <TxSheet
        open={!!pending}
        eyebrow={circleTitle(group).toUpperCase()}
        title={pending?.title ?? ''}
        amount={pending?.amount}
        note={pending?.note ?? ''}
        confirmLabel={pending?.confirmLabel ?? 'Confirm'}
        onConfirm={(options) => pending!.run(options)}
        waitForIndexer={async (result) => {
          const synced = await waitForTransaction(
            () => activityService.listCircleActivity(id, 20),
            result.hash,
          );
          setVersion((v) => v + 1);
          return synced;
        }}
        onClose={() => setPending(null)}
        onDone={() => setVersion((v) => v + 1)}
      />
    </AppShell>
  );
}

const ACTION_LABEL: Record<Exclude<ActionName, 'invite'>, (contribution: string) => string> = {
  contribute: (c) => `Contribute ${c}`,
  advance: () => 'Settle this cycle',
  start: () => 'Start the circle',
  join: (c) => `Join · lock ${c} stake`,
  leave: () => 'Leave and get my stake back',
};

function InvitesPanel({
  group,
  invites,
  canManage,
  onInvite,
  onRevoke,
}: {
  group: GroupDetail;
  invites: Invite[];
  canManage: boolean;
  onInvite: (addresses: string[]) => void;
  onRevoke: (address: string) => void;
}) {
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const memberSet = new Set(group.members.map((m) => m.walletAddress));
  const pendingInvites = invites.filter((i) => !memberSet.has(i.walletAddress));
  const parsed = parseInviteList(text, [...memberSet, ...invites.map((i) => i.walletAddress)]);
  const showError = touched && text.trim() !== '' && parsed.error;

  return (
    <section className="activity-section invites-panel">
      <div className="activity-heading">
        <div>
          <span className="eyebrow">INVITE-ONLY</span>
          <h2>
            Invites <span className="count">{pendingInvites.length}</span>
          </h2>
        </div>
      </div>
      <p className="card-note">
        Only invited wallets can join. Invites and membership are public on-chain.
        {group.status === 'forming' ? '' : ' Invites closed when the circle started.'}
      </p>
      {canManage && (
        <form
          className="invite-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (parsed.error) return;
            setText('');
            setTouched(false);
            onInvite(parsed.addresses);
          }}
        >
          <label className="form-field">
            <span>Wallet addresses to invite</span>
            <textarea
              aria-label="Wallet addresses to invite"
              aria-invalid={!!showError}
              aria-describedby="invite-help"
              rows={3}
              placeholder="G… addresses, separated by spaces, commas or new lines"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setTouched(true);
              }}
            />
            <small id="invite-help">
              Up to {MAX_INVITES_PER_CALL} per invite
              {parsed.addresses.length > 0 && ` · ${parsed.addresses.length} ready`}
            </small>
          </label>
          {showError && (
            <p className="form-error" role="alert">
              {parsed.error}
            </p>
          )}
          <button className="primary-button" type="submit" disabled={!!parsed.error}>
            Invite
          </button>
        </form>
      )}
      {pendingInvites.length === 0 ? (
        <EmptyState message="No open invites." />
      ) : (
        <ul className="invite-list" aria-label="Open invites">
          {pendingInvites.map((invite) => (
            <li key={invite.walletAddress}>
              <code>{shortAddress(invite.walletAddress)}</code>
              <small>invited {formatDate(invite.invitedAt)}</small>
              {canManage && (
                <button className="text-link" onClick={() => onRevoke(invite.walletAddress)}>
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
