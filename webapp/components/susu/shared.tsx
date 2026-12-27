'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  ExternalLink,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useState, type CSSProperties, type ReactNode } from 'react';
import { currentCycle } from '@/lib/circles/rules';
import {
  circleColor,
  circleSubtitle,
  circleTitle,
  contributionLabel,
  countdownLabel,
  potLabel,
  rotation,
  statusDetail,
  statusLabel,
  tokenSymbol,
} from '@/lib/circles/view';
import type { Circle, GroupDetail, Member, ProfileSummary } from '@/lib/domain/types';
import { formatAmount } from '@/lib/format';
import { creatorPerson, personName, type Person } from '@/lib/people';
import { shortAddress } from '@/lib/stellar/address';
import { transactionUrl } from '@/lib/stellar/explorer';
import type {
  TransactionResult,
  TxOptions,
  TxPhase,
} from '@/services/contracts/susu-contract-service';

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="Susu home">
      <span className="brand-mark">
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path
            d="M40 22C40 22 32 16 24 18C16 20 15 25 23 27.5C31 30 36 29 37 34C38 39 33 44 25 44C18 44 14 40 14 40"
            stroke="currentColor"
            strokeWidth="7.5"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </span>
      <span>susu</span>
    </Link>
  );
}

const AVATAR_COLORS = ['avatar-indigo', 'avatar-gold', 'avatar-terra', 'avatar-slate'];

/** A wallet's avatar: two characters of its address, in a colour picked from it. */
export function avatarFor(address: string): { initials: string; color: string } {
  let hash = 0;
  for (const char of address) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return { initials: address.slice(1, 3), color: AVATAR_COLORS[hash % AVATAR_COLORS.length] };
}

/**
 * The wallet's avatar image when it has one, else its initials. Falls back to
 * the initials if the image fails to load. Use inside an avatar-shaped box.
 */
export function AvatarContent({
  address,
  profile,
}: {
  address: string;
  profile?: ProfileSummary | null;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const url = profile?.avatarUrl;
  if (url && failedUrl !== url) {
    return (
      // A plain <img>: the image is a user's upload on Supabase Storage, and
      // next/image would need that host allow-listed in next.config.
      <img
        className="avatar-image"
        src={url}
        alt={personName(address, profile).name}
        loading="lazy"
        decoding="async"
        onError={() => setFailedUrl(url)}
      />
    );
  }
  return <>{avatarFor(address).initials}</>;
}

/** A wallet's avatar: its image, or two characters of its address in a colour picked from it. */
export function Avatar({
  address,
  profile,
  style,
}: {
  address: string;
  profile?: ProfileSummary | null;
  style?: CSSProperties;
}) {
  const { color } = avatarFor(address);
  return (
    <span className={`avatar ${color}`} style={style}>
      <AvatarContent address={address} profile={profile} />
    </span>
  );
}

/** Up to five member avatars, then "+N". */
export function AvatarStack({ people, count }: { people: Person[]; count?: number }) {
  const total = count ?? people.length;
  return (
    <div className="avatar-stack" aria-label={`${total} circle members`}>
      {people.slice(0, 5).map((person, i) => (
        <Avatar
          key={person.walletAddress}
          address={person.walletAddress}
          profile={person.profile}
          style={{ zIndex: 8 - i }}
        />
      ))}
      {total > 5 && <span className="avatar avatar-more">+{total - 5}</span>}
    </div>
  );
}

export function BackLink({
  href = '/groups',
  children = 'Back to circles',
}: {
  href?: string;
  children?: string;
}) {
  return (
    <Link href={href} className="back-link">
      <ChevronLeft size={16} />
      {children}
    </Link>
  );
}

/** A circle in a list: its terms, status, members and pot. */
export function GroupCard({
  circle,
  members,
  badge,
  viewer,
}: {
  circle: Circle;
  /** Members, when known, for the avatar row. */
  members?: Person[];
  badge?: string;
  /** The viewer's wallet, so their own circles say "by You". */
  viewer?: string | null;
}) {
  const creator = creatorPerson(circle);
  const createdBy = personName(creator.walletAddress, creator.profile, viewer);
  return (
    <Link href={`/groups/${circle.address}`} className="group-card">
      <div className="group-card-top">
        <div className={`group-symbol symbol-${circleColor(circle.address)}`}>
          <Users size={19} />
        </div>
        {badge && (
          <span className="turn-badge">
            <span />
            {badge}
          </span>
        )}
      </div>
      <h3>{circleTitle(circle)}</h3>
      <p className="group-sub">
        {circleSubtitle(circle)} <span>·</span> {circle.memberCount}/{circle.maxMembers} members
        {circle.inviteOnly && (
          <>
            {' '}
            <span>·</span> Invite-only
          </>
        )}
      </p>
      <p className="group-sub group-creator">
        <Avatar address={creator.walletAddress} profile={creator.profile} />
        <span>
          by <strong>{createdBy.name}</strong>
          {createdBy.address && <small> · {createdBy.address}</small>}
        </span>
      </p>
      <AvatarStack people={members ?? []} count={circle.memberCount} />
      <div className="group-card-bottom">
        <div>
          <span className="eyebrow">Pot per cycle</span>
          <strong>{potLabel(circle)}</strong>
        </div>
        <div className="countdown">
          <span className="eyebrow">{statusLabel(circle)}</span>
          <strong>{statusDetail(circle)}</strong>
        </div>
        <ChevronRight className="card-chevron" size={17} />
      </div>
    </Link>
  );
}

export interface TxSheetProps {
  open: boolean;
  /** Small heading, e.g. the circle's title. */
  eyebrow: string;
  title: string;
  /** The amount this transaction moves, if any. */
  amount?: string;
  /** What the transaction does, in plain words. */
  note: ReactNode;
  confirmLabel: string;
  /** Builds, signs and sends the transaction, reporting its phases; resolves once it's in a ledger. */
  onConfirm: (options: TxOptions) => Promise<TransactionResult>;
  /**
   * After success: resolves true once the backend shows the change (its
   * indexer has caught up), false if that's taking longer than expected.
   */
  waitForIndexer?: (result: TransactionResult) => Promise<boolean>;
  onClose: () => void;
  /** Called after a successful transaction, when the sheet is dismissed. */
  onDone?: (result: TransactionResult) => void;
}

/** What the sheet shows while a transaction is under way. */
export const TX_PHASE_LABELS: Record<TxPhase, string> = {
  simulating: 'Preparing the transaction…',
  signing: 'Waiting for your wallet to sign…',
  submitting: 'Sending to the network…',
  confirming: 'Waiting for the ledger to confirm…',
};

const TX_PHASES: TxPhase[] = ['simulating', 'signing', 'submitting', 'confirming'];

type TxSheetState =
  | { step: 'review' }
  | { step: 'pending'; phase: TxPhase }
  | { step: 'success'; result: TransactionResult; indexer: 'waiting' | 'synced' | 'slow' }
  | { step: 'failed'; message: string };

/**
 * Confirms a contract call, then shows it through every state: pending (each
 * phase, from simulation to the ledger), success (the hash, linked to the
 * block explorer, and whether Susu shows it yet) or failed (why, with a retry).
 */
export function TxSheet({
  open,
  eyebrow,
  title,
  amount,
  note,
  confirmLabel,
  onConfirm,
  waitForIndexer,
  onClose,
  onDone,
}: TxSheetProps) {
  const [state, setState] = useState<TxSheetState>({ step: 'review' });
  if (!open) return null;

  const pending = state.step === 'pending';
  const close = () => {
    // A transaction the wallet is signing can't be called back; keep the sheet up.
    if (pending) return;
    const result = state.step === 'success' ? state.result : null;
    setState({ step: 'review' });
    onClose();
    if (result) onDone?.(result);
  };

  const submit = async () => {
    setState({ step: 'pending', phase: 'simulating' });
    let result: TransactionResult;
    try {
      result = await onConfirm({
        onPhase: (phase) => setState({ step: 'pending', phase }),
      });
    } catch (error) {
      setState({
        step: 'failed',
        message: error instanceof Error ? error.message : 'The transaction failed.',
      });
      return;
    }
    setState({ step: 'success', result, indexer: waitForIndexer ? 'waiting' : 'synced' });
    if (waitForIndexer) {
      const synced = await waitForIndexer(result).catch(() => false);
      setState((current) =>
        current.step === 'success' && current.result === result
          ? { ...current, indexer: synced ? 'synced' : 'slow' }
          : current,
      );
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="contribute-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tx-title"
        aria-busy={pending}
      >
        <button className="modal-close" onClick={close} aria-label="Close" disabled={pending}>
          <X size={18} />
        </button>
        <div className="sheet-handle" />
        <span className="eyebrow">{eyebrow}</span>
        <h2 id="tx-title">{state.step === 'success' ? 'Transaction confirmed' : title}</h2>
        {state.step === 'success' ? (
          <div className="success-state">
            <div className="success-icon">
              <Check size={23} />
            </div>
            <p>
              Transaction <code>{shortAddress(state.result.hash)}</code>
              {state.result.ledger > 0 && <> · ledger {state.result.ledger}</>}
            </p>
            <a
              className="text-link"
              href={transactionUrl(state.result.hash)}
              target="_blank"
              rel="noreferrer"
            >
              Verify on-chain <ExternalLink size={13} />
            </a>
            <p className="tx-indexer" role="status">
              {state.indexer === 'waiting'
                ? 'Updating Susu with the new state…'
                : state.indexer === 'synced'
                  ? 'Susu is up to date.'
                  : 'Confirmed on-chain. Susu will show it in a moment.'}
            </p>
            <button className="primary-button full" onClick={close}>
              Done
            </button>
          </div>
        ) : (
          <>
            {amount && (
              <div className="amount-tile">
                <strong>{amount}</strong>
              </div>
            )}
            <div className="sheet-note">
              <ShieldCheck size={17} />
              <span>{note}</span>
            </div>
            {state.step === 'pending' && (
              <ol className="tx-steps" role="status" aria-label="Transaction progress">
                {TX_PHASES.map((phase, i) => {
                  const current = TX_PHASES.indexOf(state.phase);
                  const status = i < current ? 'done' : i === current ? 'current' : 'todo';
                  return (
                    <li key={phase} className={`tx-step tx-step-${status}`}>
                      {status === 'done' ? <Check size={12} /> : <span />}
                      {TX_PHASE_LABELS[phase]}
                    </li>
                  );
                })}
              </ol>
            )}
            {state.step === 'failed' && (
              <p className="form-error" role="alert">
                {state.message}
              </p>
            )}
            <button className="primary-button full" disabled={pending} onClick={submit}>
              {pending
                ? TX_PHASE_LABELS[state.phase]
                : state.step === 'failed'
                  ? 'Try again'
                  : confirmLabel}{' '}
              <ArrowUpRight size={17} />
            </button>
            <p className="fine-print">You&apos;ll review and sign this in your wallet.</p>
          </>
        )}
      </section>
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** Copies a full address and shows it shortened. */
export function CopyAddress({
  address,
  label = 'Copy address',
}: {
  address: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy-address"
      onClick={() => {
        void navigator.clipboard?.writeText(address).catch(() => {});
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      }}
    >
      <span>{shortAddress(address)}</span>
      {copied ? <Check size={15} /> : <Copy size={15} />}
      <span className="sr-only">{copied ? 'Copied' : label}</span>
    </button>
  );
}

export function PageNotice({ text }: { text: string }) {
  return (
    <div className="page-notice">
      <CircleHelp size={16} />
      {text}
    </div>
  );
}

export function ExplorerLink({ hash, children }: { hash: string; children: ReactNode }) {
  return (
    <a href={transactionUrl(hash)} target="_blank" rel="noreferrer">
      {children} <ExternalLink size={12} />
    </a>
  );
}

/** One member's standing: received the pot, receiving now, missed payments. */
function memberStatus(circle: GroupDetail, member: Member): string {
  const cycle = currentCycle(circle);
  if (member.paidOut) return 'Received the pot';
  if (cycle?.recipientAddress === member.walletAddress) return 'Receiving this cycle';
  if (circle.status === 'forming') return `Payout #${member.position + 1}`;
  return 'Waiting';
}

/** The short address under a named member ("GAOJ…SKQB · "), since names aren't unique. */
function memberAddressNote(member: Member, viewer: string | null): string {
  const { address } = personName(member.walletAddress, member.profile, viewer);
  return address ? `${address} · ` : '';
}

/** Members in payout order (sign-up order), with stake and missed payments. */
export function MembersList({ circle, viewer }: { circle: GroupDetail; viewer: string | null }) {
  const symbol = tokenSymbol(circle);
  return (
    <ol className="member-list" aria-label="Members in payout order">
      {rotation(circle).map((member) => (
        <li key={member.walletAddress} className="member-row">
          <span className="member-position">{member.position + 1}</span>
          <Avatar address={member.walletAddress} profile={member.profile} />
          <span className="member-copy">
            <strong>
              {personName(member.walletAddress, member.profile, viewer).name}
              {member.walletAddress === circle.initiatorAddress && <small> · creator</small>}
            </strong>
            <small>
              {memberAddressNote(member, viewer)}
              Stake {formatAmount(member.stake, symbol)}
              {member.missedCount > 0 &&
                ` · missed ${member.missedCount} ${member.missedCount === 1 ? 'payment' : 'payments'}`}
            </small>
          </span>
          <span className="member-status">{memberStatus(circle, member)}</span>
        </li>
      ))}
    </ol>
  );
}

/** "Due in 2 days, 4 hrs" for the current cycle, or the first due date while forming. */
export function deadlineLabel(
  circle: GroupDetail,
  now: Date = new Date(),
  timeZone?: string,
): string {
  const cycle = currentCycle(circle);
  if (cycle) return countdownLabel(cycle.deadline, now, timeZone);
  if (circle.status === 'forming') {
    return circle.firstDue
      ? `First due: ${countdownLabel(circle.firstDue, now, timeZone)}`
      : 'Starts when full';
  }
  return 'Completed';
}

export { contributionLabel };
