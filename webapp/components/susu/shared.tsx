'use client';

import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  ExternalLink,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { CircleSummary } from '@/lib/domain/types';
import { sampleMembers } from '@/lib/sample-data';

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

export function AvatarStack({ count = 5 }: { count?: number }) {
  return (
    <div className="avatar-stack" aria-label={`${count} circle members`}>
      {sampleMembers.slice(0, Math.min(count, 5)).map((m, i) => (
        <span key={m.initials} className={`avatar ${m.color}`} style={{ zIndex: 8 - i }}>
          {m.initials}
        </span>
      ))}
      {count > 5 && <span className="avatar avatar-more">+{count - 5}</span>}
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

export function GroupCard({ group }: { group: CircleSummary }) {
  return (
    <Link href={`/groups/${group.id}`} className="group-card">
      <div className="group-card-top">
        <div className={`group-symbol symbol-${group.color}`}>
          <Users size={19} />
        </div>
        {group.isYourTurn && (
          <span className="turn-badge">
            <span />
            Your turn
          </span>
        )}
      </div>
      <h3>{group.name}</h3>
      <p className="group-sub">
        {group.memberCount} members <span>·</span> {group.amountLabel} / cycle
      </p>
      <AvatarStack count={group.memberCount} />
      <div className="group-card-bottom">
        <div>
          <span className="eyebrow">Current pot</span>
          <strong>{group.potLabel}</strong>
        </div>
        <div className="countdown">
          <span className="eyebrow">Next payout in</span>
          <strong>{group.nextPayoutLabel}</strong>
        </div>
        <ChevronRight className="card-chevron" size={17} />
      </div>
    </Link>
  );
}

export function ContributionSheet({
  open,
  onClose,
  onSuccess,
  amount = '50 XLM',
}: {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  amount?: string;
}) {
  const [confirmed, setConfirmed] = useState(false);
  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
          setConfirmed(false);
        }
      }}
    >
      <section
        className="contribute-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="contribute-title"
      >
        <button
          className="modal-close"
          onClick={() => {
            onClose();
            setConfirmed(false);
          }}
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <div className="sheet-handle" />
        <span className="eyebrow">SUNDAY BEST CIRCLE</span>
        <h2 id="contribute-title">{confirmed ? 'Contribution queued' : 'Your contribution'}</h2>
        {confirmed ? (
          <div className="success-state">
            <div className="success-icon">
              <Check size={23} />
            </div>
            <p>Your contribution is awaiting wallet confirmation.</p>
            <div className="skeleton-line" />
            <div className="skeleton-line short" />
            <button
              className="primary-button full"
              onClick={() => {
                onClose();
                setConfirmed(false);
                onSuccess?.();
              }}
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="amount-tile">
              <strong>{amount}</strong>
              <span>≈ $62.50 USD</span>
            </div>
            <div className="sheet-note">
              <ShieldCheck size={17} />
              <span>Your contribution will be held securely until the payout cycle closes.</span>
            </div>
            <button className="primary-button full" onClick={() => setConfirmed(true)}>
              Confirm contribution <ArrowUpRight size={17} />
            </button>
            <p className="fine-print">You&apos;ll review and approve this in your wallet.</p>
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
  action?: React.ReactNode;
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

export function VerifyLink({ label = 'Verify on-chain' }: { label?: string }) {
  return (
    <details className="verify-details">
      <summary>
        {label}
        <ChevronDown size={14} />
      </summary>
      <div className="verify-content">
        <span>Transaction reference</span>
        <code>GAB7...KQ92</code>
        <a href="#transaction-reference" onClick={(e) => e.preventDefault()}>
          View explorer <ExternalLink size={12} />
        </a>
      </div>
    </details>
  );
}

export function CopyAddress() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      className="copy-address"
      onClick={() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      }}
    >
      <span>GDC3...9XLM...4K2</span>
      {copied ? <Check size={15} /> : <Copy size={15} />}
      <span className="sr-only">{copied ? 'Copied' : 'Copy wallet address'}</span>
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

export function SmallLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link className="text-link" href={href}>
      {children}
      <ArrowUpRight size={15} />
    </Link>
  );
}
