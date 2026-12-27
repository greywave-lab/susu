import type { ChainEvent } from '@/lib/domain/types';
import { formatAmount, formatDateTime } from '@/lib/format';
import { personLabel, type ProfileLookup } from '@/lib/people';

/**
 * Turns contract events (see contracts/susu-group/src/events.rs) into feed
 * entries. An event's first topic is its name; the rest of its topics
 * (`#[topic]` fields) come first in `topics`, and its other fields are in
 * `data`, keyed by field name. Numbers that don't fit a u32 (i128 amounts,
 * u64 timestamps) may arrive as strings, so every read is tolerant.
 */

export type ActivityKind =
  | 'joined'
  | 'left'
  | 'invited'
  | 'revoked'
  | 'started'
  | 'cycle'
  | 'contribution'
  | 'penalty'
  | 'payout'
  | 'completed'
  | 'created'
  | 'other';

/** One event, ready to show in a feed. */
export interface ActivityEntry {
  id: string;
  circleAddress: string | null;
  kind: ActivityKind;
  title: string;
  detail: string;
  timeLabel: string;
  txHash: string;
  ledger: number;
}

function topic(event: ChainEvent, index: number): unknown {
  return Array.isArray(event.topics) ? event.topics[index] : undefined;
}

function field(event: ChainEvent, key: string): unknown {
  return event.data && typeof event.data === 'object'
    ? (event.data as Record<string, unknown>)[key]
    : undefined;
}

function text(value: unknown): string {
  return value === undefined || value === null ? '' : String(value);
}

/** A u32/u64 that may come as a number or a string. */
function int(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

/** An i128 amount that may come as a number or a string. */
function amount(value: unknown): string {
  const raw = text(value);
  return /^-?\d+$/.test(raw) ? raw : '0';
}

/** A timestamp that may be seconds since the epoch or an ISO string. */
function time(value: unknown): string | null {
  if (value === undefined || value === null || value === '') return null;
  const raw = text(value);
  if (/^\d+$/.test(raw)) return new Date(Number(raw) * 1000).toISOString();
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export interface DescribeOptions {
  /** Token symbol for amounts in this circle. */
  symbol: string;
  /** The viewer's wallet, shown as "You". */
  viewer?: string | null;
  /** Names for wallets, from data already loaded (e.g. the circle's members). */
  profiles?: ProfileLookup;
  /** The viewer's own IANA timezone; falls back to UTC when not yet known. */
  timeZone?: string;
}

/** "You", a display name with the short address ("Ada · GAOJ…SKQB"), or the short address. */
export function who(address: string, viewer?: string | null, profiles?: ProfileLookup): string {
  return personLabel(address, profiles?.get(address), viewer);
}

export function describeEvent(event: ChainEvent, options: DescribeOptions): ActivityEntry {
  const { symbol, viewer, profiles, timeZone } = options;
  const money = (value: unknown) => formatAmount(amount(value), symbol);
  const person = (value: unknown) => who(text(value), viewer, profiles);
  const base = {
    id: `${event.txHash}:${event.eventIndex}:${event.ledger}`,
    circleAddress: event.circleAddress,
    timeLabel: formatDateTime(event.ledgerClosedAt, timeZone),
    txHash: event.txHash,
    ledger: event.ledger,
  };
  const entry = (kind: ActivityKind, title: string, detail: string): ActivityEntry => ({
    ...base,
    kind,
    title,
    detail,
  });

  switch (event.name) {
    case 'member_joined':
      return entry(
        'joined',
        `${person(topic(event, 0))} joined`,
        `Position ${int(field(event, 'position')) + 1} · ${money(field(event, 'stake'))} stake locked`,
      );
    case 'member_left':
      return entry(
        'left',
        `${person(topic(event, 0))} left`,
        `${money(field(event, 'refund'))} stake refunded`,
      );
    case 'member_invited':
      return entry('invited', `${person(topic(event, 0))} invited`, 'Can now join this circle');
    case 'invite_revoked':
      return entry(
        'revoked',
        `Invite for ${person(topic(event, 0))} revoked`,
        'Can no longer join',
      );
    case 'group_started':
      return entry(
        'started',
        'Circle started',
        `${int(field(event, 'member_count'))} members · cycle 1 begins`,
      );
    case 'cycle_started': {
      const deadline = time(field(event, 'deadline'));
      return entry(
        'cycle',
        `Cycle ${int(topic(event, 0))} started`,
        `${person(field(event, 'recipient'))} receives the pot${deadline ? ` · due ${formatDateTime(deadline, timeZone)}` : ''}`,
      );
    }
    case 'contribution_made':
      return entry(
        'contribution',
        `${person(topic(event, 0))} contributed`,
        `${money(field(event, 'amount'))} · cycle ${int(field(event, 'cycle'))}`,
      );
    case 'stake_slashed': {
      const slashed = amount(field(event, 'amount'));
      return entry(
        'penalty',
        `${person(topic(event, 0))} missed cycle ${int(field(event, 'cycle'))}`,
        slashed === '0'
          ? 'No stake left to cover it'
          : `${money(slashed)} taken from their stake to cover it`,
      );
    }
    case 'payout_released':
      return entry(
        'payout',
        `Payout released to ${person(topic(event, 0))}`,
        `${money(field(event, 'amount'))} · cycle ${int(field(event, 'cycle'))}`,
      );
    case 'group_completed':
      return entry(
        'completed',
        'Circle completed',
        'Every member received the pot; stakes refunded',
      );
    case 'group_created':
      return entry(
        'created',
        `Circle created by ${person(topic(event, 0))}`,
        'Deployed by the factory',
      );
    default:
      return entry('other', event.name.replace(/_/g, ' '), '');
  }
}

/** Whether `address` paid cycle `cycle`, from the circle's `contribution_made` events. */
export function hasContributed(
  events: ChainEvent[],
  address: string | null,
  cycle: number,
): boolean {
  if (!address) return false;
  return events.some(
    (event) =>
      event.name === 'contribution_made' &&
      text(topic(event, 0)) === address &&
      int(field(event, 'cycle')) === cycle,
  );
}

/** Newest first: by ledger, then by position within the ledger. */
export function newestFirst(events: ChainEvent[]): ChainEvent[] {
  return [...events].sort((a, b) => b.ledger - a.ledger || b.eventIndex - a.eventIndex);
}
