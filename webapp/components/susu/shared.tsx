'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  ExternalLink,
  Home,
  Plus,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';

export const members = [
  { name: 'You', initials: 'AM', color: 'avatar-indigo' },
  { name: 'Kofi', initials: 'KO', color: 'avatar-gold' },
  { name: 'Amara', initials: 'AJ', color: 'avatar-terra' },
  { name: 'Lena', initials: 'LN', color: 'avatar-slate' },
  { name: 'Kwame', initials: 'KB', color: 'avatar-indigo' },
  { name: 'Zuri', initials: 'ZM', color: 'avatar-gold' },
];

export const groups = [
  {
    id: 'circle-01',
    name: 'Sunday Best Circle',
    members: 6,
    pot: '250 XLM',
    amount: '50 XLM',
    deadline: '2 days, 4 hrs',
    yourTurn: true,
    colors: 'indigo',
  },
  {
    id: 'circle-02',
    name: 'The Builders Fund',
    members: 8,
    pot: '640 XLM',
    amount: '80 XLM',
    deadline: '5 days, 12 hrs',
    yourTurn: false,
    colors: 'terra',
  },
  {
    id: 'circle-03',
    name: 'Cousins & Co.',
    members: 5,
    pot: '175 XLM',
    amount: '35 XLM',
    deadline: '1 day, 8 hrs',
    yourTurn: false,
    colors: 'gold',
  },
];

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link href="/" className={`brand ${inverse ? 'brand-inverse' : ''}`} aria-label="Susu home">
      <span className="brand-mark">s</span>
      <span>susu</span>
    </Link>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [connected, setConnected] = useState(false);
  const nav = [
    { href: '/groups', label: 'My circles', icon: Users },
    { href: '/profile', label: 'My profile', icon: Home },
  ];
  return (
    <div className="app-frame">
      <header className="topbar">
        <Logo />
        <nav className="desktop-nav" aria-label="Main navigation">
          {nav.map(({ href, label }) => (
            <Link
              key={href}
              href={href}
              className={pathname.startsWith(href) ? 'nav-link active' : 'nav-link'}
            >
              {label}
            </Link>
          ))}
        </nav>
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
    </div>
  );
}

export function AvatarStack({ count = 5 }: { count?: number }) {
  return (
    <div className="avatar-stack" aria-label={`${count} circle members`}>
      {members.slice(0, Math.min(count, 5)).map((m, i) => (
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

export function GroupCard({ group }: { group: (typeof groups)[number] }) {
  return (
    <Link href={`/groups/${group.id}`} className="group-card">
      <div className="group-card-top">
        <div className={`group-symbol symbol-${group.colors}`}>
          <Users size={19} />
        </div>
        {group.yourTurn && (
          <span className="turn-badge">
            <span />
            Your turn
          </span>
        )}
      </div>
      <h3>{group.name}</h3>
      <p className="group-sub">
        {group.members} members <span>·</span> {group.amount} / cycle
      </p>
      <AvatarStack count={group.members} />
      <div className="group-card-bottom">
        <div>
          <span className="eyebrow">Current pot</span>
          <strong>{group.pot}</strong>
        </div>
        <div className="countdown">
          <span className="eyebrow">Next payout in</span>
          <strong>{group.deadline}</strong>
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
