'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowDownLeft,
  ChevronDown,
  CirclePlay,
  ExternalLink,
  Flag,
  Gift,
  LogOut,
  Mail,
  MailX,
  RotateCw,
  ShieldAlert,
  Sparkles,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import type { ActivityEntry, ActivityKind } from '@/lib/activity';
import { transactionUrl } from '@/lib/stellar/explorer';

const KIND_STYLE: Record<ActivityKind, { icon: LucideIcon; tone: string }> = {
  joined: { icon: UserPlus, tone: 'indigo' },
  left: { icon: LogOut, tone: 'muted' },
  invited: { icon: Mail, tone: 'indigo' },
  revoked: { icon: MailX, tone: 'muted' },
  started: { icon: CirclePlay, tone: 'gold' },
  cycle: { icon: RotateCw, tone: 'muted' },
  contribution: { icon: ArrowDownLeft, tone: 'terra' },
  penalty: { icon: ShieldAlert, tone: 'indigo' },
  payout: { icon: Gift, tone: 'gold' },
  completed: { icon: Flag, tone: 'gold' },
  created: { icon: Sparkles, tone: 'indigo' },
  other: { icon: RotateCw, tone: 'muted' },
};

/** A feed entry, optionally labelled with its circle (in feeds that mix circles). */
export type FeedEntry = ActivityEntry & { circleLabel?: string };

/**
 * A timeline of contract events, each with a "Verify on-chain" disclosure
 * that links the transaction on stellar.expert, so anyone can check the
 * event against the chain rather than trusting the backend's copy.
 */
export function ActivityFeed({ entries }: { entries: FeedEntry[] }) {
  const [open, setOpen] = useState<string | null>(null);

  if (entries.length === 0) {
    return <p className="activity-empty">No activity yet.</p>;
  }

  return (
    <div className="activity-feed">
      {entries.map((entry) => {
        const { icon: Icon, tone } = KIND_STYLE[entry.kind];
        const expanded = open === entry.id;
        return (
          <article className="activity-entry" key={entry.id}>
            <div className={`activity-icon tone-${tone}`}>
              <Icon size={16} />
            </div>
            <div className="activity-copy">
              <strong>{entry.title}</strong>
              <span>{entry.detail}</span>
              {entry.circleLabel && entry.circleAddress && (
                <Link className="text-link" href={`/groups/${entry.circleAddress}`}>
                  {entry.circleLabel}
                </Link>
              )}
            </div>
            <time>{entry.timeLabel}</time>
            <button
              className="verify-toggle"
              onClick={() => setOpen(expanded ? null : entry.id)}
              aria-expanded={expanded}
            >
              Verify on-chain <ChevronDown size={14} />
            </button>
            {expanded && (
              <div className="inline-verify">
                <span>
                  Transaction <code>{`${entry.txHash.slice(0, 6)}…${entry.txHash.slice(-4)}`}</code>
                </span>
                <span>
                  Ledger <code>{entry.ledger.toLocaleString('en-US')}</code>
                </span>
                <a
                  href={transactionUrl(entry.txHash)}
                  target="_blank"
                  rel="noreferrer"
                  title="View this transaction on stellar.expert"
                >
                  Open explorer <ExternalLink size={12} />
                </a>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
