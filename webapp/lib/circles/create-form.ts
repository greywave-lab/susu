import { parseAmount } from '@/lib/format';
import {
  amountError,
  contractAddressError,
  cycleDurationError,
  firstDueError,
  maxMembersError,
} from '@/lib/validation/rules';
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
 * Field errors for the form's current values, checked against the limits
 * `GroupConfig::is_valid` enforces (see lib/validation/rules.ts). Empty when
 * the form can be submitted.
 */
export function createFormErrors(values: CreateFormValues, now: Date): CreateFormErrors {
  const errors: CreateFormErrors = {};
  const set = (key: keyof CreateFormValues, error: string | null) => {
    if (error) errors[key] = error;
  };

  set(
    'tokenAddress',
    values.tokenAddress ? contractAddressError(values.tokenAddress) : 'Choose an asset.',
  );
  set('amount', amountError(values.amount));
  const cadence = CADENCES[values.cadence];
  set('cadence', cadence ? cycleDurationError(cadence.seconds) : 'Choose a cycle length.');
  set('maxMembers', maxMembersError(values.maxMembers));
  if (values.firstDue) set('firstDue', firstDueError(new Date(values.firstDue), now));
  return errors;
}

/** Validates the form and builds the factory's `create_group` config. */
export function validateCreateForm(values: CreateFormValues, now: Date): CreateFormResult {
  const errors = createFormErrors(values, now);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    input: {
      tokenAddress: values.tokenAddress,
      contributionAmount: parseAmount(values.amount)!,
      cycleDurationSecs: CADENCES[values.cadence].seconds,
      maxMembers: values.maxMembers,
      firstDue: values.firstDue ? new Date(values.firstDue) : undefined,
      inviteOnly: values.inviteOnly,
    },
  };
}
