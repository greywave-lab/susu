/** Stellar assets use 7 decimal places. */
export const STELLAR_DECIMALS = 7;

const DAY = 24 * 60 * 60;

/**
 * Formats an amount in the token's smallest unit (as a string, since it can
 * exceed Number's safe range) for display, e.g. ("500000000", "XLM") -> "50 XLM".
 */
export function formatAmount(units: string, symbol: string, decimals = STELLAR_DECIMALS): string {
  const value = BigInt(units);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = (abs % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  const wholeLabel = whole.toLocaleString('en-US');
  const number = fraction ? `${wholeLabel}.${fraction}` : wholeLabel;
  return `${negative ? '-' : ''}${number} ${symbol}`;
}

/**
 * Parses a user-entered amount ("50", "12.5") into the token's smallest unit,
 * or null when it isn't a positive number with at most `decimals` decimals.
 */
export function parseAmount(input: string, decimals = STELLAR_DECIMALS): bigint | null {
  const match = input.trim().match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  if (fraction.length > decimals) return null;
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(fraction.padEnd(decimals, '0'));
  return units > 0n ? units : null;
}

/** Multiplies an amount string by a whole number, e.g. the pot: contribution × members. */
export function multiplyAmount(units: string, times: number): string {
  return (BigInt(units) * BigInt(times)).toString();
}

/** Sums amount strings. */
export function sumAmounts(amounts: string[]): string {
  return amounts.reduce((total, amount) => total + BigInt(amount), 0n).toString();
}

/** "Weekly", "Every 2 weeks", "Monthly" for the usual lengths, otherwise "Every 3 days" etc. */
export function formatCadence(seconds: number): string {
  if (seconds === 7 * DAY) return 'Weekly';
  if (seconds === 14 * DAY) return 'Every 2 weeks';
  if (seconds === 30 * DAY) return 'Monthly';
  if (seconds === DAY) return 'Daily';
  return `Every ${formatDuration(seconds)}`;
}

/** "7 days", "1 day", "3 hrs", "5 mins": the largest whole unit. */
export function formatDuration(seconds: number): string {
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (seconds >= DAY && seconds % DAY === 0) return plural(seconds / DAY, 'day');
  if (seconds >= 3600 && seconds % 3600 === 0) return plural(seconds / 3600, 'hr');
  if (seconds >= 60 && seconds % 60 === 0) return plural(seconds / 60, 'min');
  return plural(seconds, 'sec');
}

/** Formats the time until `target` as "2 days, 4 hrs", "3 hrs, 5 mins", or "Now". */
export function formatTimeUntil(target: Date, now: Date = new Date()): string {
  const minutes = Math.floor((target.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return 'Now';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (days > 0) return `${plural(days, 'day')}, ${plural(hours, 'hr')}`;
  if (hours > 0) return `${plural(hours, 'hr')}, ${plural(mins, 'min')}`;
  return plural(mins, 'min');
}

/** "Jan 5, 2027". */
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/**
 * "Jan 5, 2027, 10:42 AM" in `timeZone` (with its abbreviation appended), or
 * in UTC when no timezone is given — the safe default before the viewer's own
 * timezone is known (see `useLocalTimeZone`), since the server rendering the
 * first paint has no way to know it.
 */
export function formatDateTime(iso: string, timeZone?: string): string {
  if (!timeZone) {
    return `${new Date(iso).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'UTC',
    })} UTC`;
  }
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
    timeZoneName: 'short',
  });
}

/** "01", "12": two-digit counters for headers. */
export function twoDigits(n: number): string {
  return String(n).padStart(2, '0');
}
