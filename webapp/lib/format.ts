/** Stellar assets use 7 decimal places. */
export const STELLAR_DECIMALS = 7;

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
