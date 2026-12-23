import { MAX_FIRST_DUE_DELAY_MS, MAX_MEMBERS, MIN_MEMBERS } from '@/lib/circles/rules';
import { parseAmount } from '@/lib/format';
import type { CreateCircleInput } from '@/services/contracts/susu-contract-service';

/** Cycle lengths the form offers, in seconds (a month is 30 days). */
export const CADENCES = {
  weekly: { label: 'Weekly', seconds: 7 * 24 * 60 * 60 },
  biweekly: { label: 'Every 2 weeks', seconds: 14 * 24 * 60 * 60 },
  monthly: { label: 'Monthly (30 days)', seconds: 30 * 24 * 60 * 60 },
} as const;

export type Cadence = keyof typeof CADENCES;

/** The create form's raw values. */
export interface CreateFormValues {
  tokenAddress: string;
  amount: string;
  cadence: Cadence;
  maxMembers: number;
  /** A `datetime-local` value, or '' for no date. */
  firstDue: string;
  inviteOnly: boolean;
}

export type CreateFormErrors = Partial<Record<keyof CreateFormValues, string>>;

export type CreateFormResult =
  { ok: true; input: CreateCircleInput } | { ok: false; errors: CreateFormErrors };

/**
 * Checks the form against the limits `GroupConfig::is_valid` enforces, and
 * builds the factory's `create_group` config.
 */
export function validateCreateForm(values: CreateFormValues, now: Date): CreateFormResult {
  const errors: CreateFormErrors = {};

  if (!values.tokenAddress) errors.tokenAddress = 'Choose an asset.';

  const amount = parseAmount(values.amount);
  if (amount === null) errors.amount = 'Enter an amount above 0, with at most 7 decimals.';

  const cadence = CADENCES[values.cadence];
  if (!cadence) errors.cadence = 'Choose a cycle length.';

  if (
    !Number.isInteger(values.maxMembers) ||
    values.maxMembers < MIN_MEMBERS ||
    values.maxMembers > MAX_MEMBERS
  ) {
    errors.maxMembers = `Choose ${MIN_MEMBERS} to ${MAX_MEMBERS} members.`;
  }

  let firstDue: Date | undefined;
  if (values.firstDue) {
    firstDue = new Date(values.firstDue);
    if (Number.isNaN(firstDue.getTime())) {
      errors.firstDue = 'Enter a valid date and time.';
    } else if (firstDue.getTime() <= now.getTime()) {
      errors.firstDue = 'The first due date must be in the future.';
    } else if (firstDue.getTime() > now.getTime() + MAX_FIRST_DUE_DELAY_MS) {
      errors.firstDue = 'The first due date can be at most a year ahead.';
    }
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    input: {
      tokenAddress: values.tokenAddress,
      contributionAmount: amount!,
      cycleDurationSecs: cadence.seconds,
      maxMembers: values.maxMembers,
      firstDue,
      inviteOnly: values.inviteOnly,
    },
  };
}
