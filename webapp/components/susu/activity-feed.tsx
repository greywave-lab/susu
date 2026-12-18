'use client';

import { useState } from 'react';
import {
  ArrowDownLeft,
  ChevronDown,
  ExternalLink,
  Gift,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ActivityEntry, ActivityKind } from '@/lib/domain/types';

const KIND_STYLE: Record<ActivityKind, { icon: typeof Gift; tone: string }> = {
  contribution: { icon: ArrowDownLeft, tone: 'terra' },
  payout: { icon: Gift, tone: 'gold' },
  cycle_completed: { icon: ShieldCheck, tone: 'muted' },
  penalty: { icon: ShieldAlert, tone: 'indigo' },
};

/** An icon-coded timeline of on-chain events, each with a "Verify on-chain" disclosure. */
export function ActivityFeed({ entries }: { entries: ActivityEntry[] }) {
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
                  Transaction <code>{entry.txHash}</code>
                </span>
                <span>
                  Ledger <code>{entry.ledger}</code>
                </span>
                <a href="#chain" onClick={(e) => e.preventDefault()}>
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
