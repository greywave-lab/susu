import { parseAmount, STELLAR_DECIMALS } from '@/lib/format';
import { isAccountAddress, isContractAddress } from '@/lib/stellar/address';

/**
 * Every input rule the webapp checks, in one place. The limits mirror the
 * contracts (`susu_types::config`, `MAX_INVITES_PER_CALL`) and the backend's
 * request validation, so a form only submits what the contract and the API
 * would accept. Each validator returns an error message, or null when valid.
 */

/** Fewest members a circle can have, and start with (`MIN_MEMBERS`). */
export const MIN_MEMBERS = 2;

/** Most members a circle can have (`MAX_MEMBERS`). */
export const MAX_MEMBERS = 12;

/** Shortest cycle, in seconds (`MIN_CYCLE_DURATION`: one minute). */
export const MIN_CYCLE_DURATION = 60;

/** Longest cycle, in seconds (`MAX_CYCLE_DURATION`: 365 days). */
export const MAX_CYCLE_DURATION = 365 * 24 * 60 * 60;

/** Furthest ahead a first due date may be, in seconds (`MAX_FIRST_DUE_DELAY`). */
export const MAX_FIRST_DUE_DELAY = 365 * 24 * 60 * 60;

/** The same, in milliseconds, for Date arithmetic. */
export const MAX_FIRST_DUE_DELAY_MS = MAX_FIRST_DUE_DELAY * 1000;

/** Most addresses one `invite` call accepts (`MAX_INVITES_PER_CALL`). */
export const MAX_INVITES_PER_CALL = 20;

/** Decimal places of a contribution amount (Stellar assets use 7). */
export const AMOUNT_DECIMALS = STELLAR_DECIMALS;

/** List endpoints' `limit` and `offset` (`GET /v1/groups`). */
export const PAGINATION = { minLimit: 1, maxLimit: 100, defaultLimit: 20, minOffset: 0 } as const;

/** `GET /v1/groups/:address/activity?limit=`. */
export const ACTIVITY_LIMIT = { min: 1, max: 100, default: 50 } as const;

export function accountAddressError(value: string): string | null {
  if (!value.trim()) return 'Enter a wallet address (G…).';
  return isAccountAddress(value.trim()) ? null : 'That isn’t a valid wallet address (G…).';
}

export function contractAddressError(value: string): string | null {
  if (!value.trim()) return 'Enter a circle address (C…).';
  return isContractAddress(value.trim()) ? null : 'That isn’t a valid circle address (C…).';
}

/** A contribution: above 0, with at most 7 decimal places. */
export function amountError(value: string): string | null {
  if (!value.trim()) return 'Enter an amount.';
  return parseAmount(value, AMOUNT_DECIMALS) === null
    ? `Enter an amount above 0, with at most ${AMOUNT_DECIMALS} decimals.`
    : null;
}

export function cycleDurationError(seconds: number): string | null {
  return Number.isInteger(seconds) && seconds >= MIN_CYCLE_DURATION && seconds <= MAX_CYCLE_DURATION
    ? null
    : 'Choose a cycle between 1 minute and 365 days.';
}

export function maxMembersError(count: number): string | null {
  return Number.isInteger(count) && count >= MIN_MEMBERS && count <= MAX_MEMBERS
    ? null
    : `Choose ${MIN_MEMBERS} to ${MAX_MEMBERS} members.`;
}

/**
 * The optional first due date: after now, and at most a year ahead.
 * Compared in whole seconds, as the contract stores ledger timestamps.
 */
export function firstDueError(value: Date | undefined, now: Date): string | null {
  if (value === undefined) return null;
  if (Number.isNaN(value.getTime())) return 'Enter a valid date and time.';
  const due = Math.floor(value.getTime() / 1000);
  const current = Math.floor(now.getTime() / 1000);
  if (due <= current) return 'The first due date must be in the future.';
  if (due > current + MAX_FIRST_DUE_DELAY) return 'The first due date can be at most a year ahead.';
  return null;
}

export interface InviteListResult {
  /** Valid, unique, new addresses, ready for `invite`. */
  addresses: string[];
  error: string | null;
}

/**
 * Pasted wallet addresses for an invite: separated by spaces, commas or new
 * lines; each a valid G… address; no repeats; not already invited or a
 * member (`exclude`); 1 to 20 per invite.
 */
export function parseInviteList(text: string, exclude: Iterable<string> = []): InviteListResult {
  const entries = text
    .split(/[\s,;]+/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (entries.length === 0) {
    return { addresses: [], error: 'Add at least one wallet address (G…).' };
  }
  const invalid = entries.filter((entry) => !isAccountAddress(entry));
  if (invalid.length) {
    const shown = invalid.slice(0, 3).join(', ');
    return {
      addresses: [],
      error: `Not wallet addresses: ${shown}${invalid.length > 3 ? '…' : ''}`,
    };
  }
  if (new Set(entries).size !== entries.length) {
    return { addresses: [], error: 'Each address can only be listed once.' };
  }
  const skip = new Set(exclude);
  const fresh = entries.filter((address) => !skip.has(address));
  if (fresh.length === 0) {
    return { addresses: [], error: 'Those wallets are already invited or members.' };
  }
  if (fresh.length > MAX_INVITES_PER_CALL) {
    return { addresses: [], error: `At most ${MAX_INVITES_PER_CALL} addresses per invite.` };
  }
  return { addresses: fresh, error: null };
}

export function paginationError(limit: number, offset: number): string | null {
  if (!Number.isInteger(limit) || limit < PAGINATION.minLimit || limit > PAGINATION.maxLimit) {
    return `limit must be ${PAGINATION.minLimit} to ${PAGINATION.maxLimit}.`;
  }
  if (!Number.isInteger(offset) || offset < PAGINATION.minOffset) {
    return 'offset must be 0 or more.';
  }
  return null;
}

export function activityLimitError(limit: number): string | null {
  return Number.isInteger(limit) && limit >= ACTIVITY_LIMIT.min && limit <= ACTIVITY_LIMIT.max
    ? null
    : `limit must be ${ACTIVITY_LIMIT.min} to ${ACTIVITY_LIMIT.max}.`;
}
