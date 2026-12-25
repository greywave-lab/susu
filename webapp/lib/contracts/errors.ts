/**
 * Turns whatever a contract call threw (a failed simulation, a wallet that
 * declined, an RPC error) into one error with a message a member can act on.
 *
 * Contract errors arrive inside the RPC's diagnostic text as
 * `Error(Contract, #<code>)`. The codes are the contracts' public interface
 * (`GroupError` in susu-group, `FactoryError` in susu-factory) and never
 * change, so they are mapped here by number.
 */

export type ContractName = 'factory' | 'group';

export type ContractCallErrorKind =
  | 'contract'
  | 'wallet-declined'
  | 'no-wallet'
  | 'insufficient-balance'
  | 'unfunded-account'
  | 'unknown';

export class ContractCallError extends Error {
  readonly kind: ContractCallErrorKind;
  /** The contract's error code, for `kind: 'contract'`. */
  readonly code?: number;

  constructor(
    message: string,
    kind: ContractCallErrorKind,
    options: { code?: number; cause?: unknown } = {},
  ) {
    super(message, { cause: options.cause });
    this.name = 'ContractCallError';
    this.kind = kind;
    this.code = options.code;
  }
}

/** `GroupError` codes (contracts/susu-group/src/error.rs). */
export const GROUP_ERROR_MESSAGES: Record<number, string> = {
  1: 'The circle’s terms break one of the contract’s limits.',
  2: 'This circle has already started, so that’s no longer possible.',
  3: 'This wallet is already a member of the circle.',
  4: 'This wallet isn’t a member of the circle.',
  5: 'A circle needs at least 2 members to start.',
  6: 'This circle isn’t running, so there’s no cycle to pay or settle.',
  7: 'You’ve already paid this cycle.',
  8: 'This cycle can’t be settled yet: someone hasn’t paid and the deadline hasn’t passed.',
  9: 'That cycle doesn’t exist yet.',
  10: 'This circle is invite-only and your wallet hasn’t been invited.',
  11: 'Invites are only for invite-only circles.',
  12: 'Too many addresses at once: invite at most 20 per transaction.',
};

/** `FactoryError` codes (contracts/susu-factory/src/error.rs). */
export const FACTORY_ERROR_MESSAGES: Record<number, string> = {
  1: 'Creating circles is paused right now. Try again later.',
  2: 'Creating circles isn’t paused.',
  3: 'No admin transfer is pending.',
  4: 'That address isn’t a circle created by Susu.',
  5: 'Asked for too many circles at once.',
  6: 'The circle’s terms break one of the contract’s limits (check the first due date and amounts).',
};

const CONTRACT_ERROR = /Error\(Contract, #(\d+)\)/;

function textOf(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return String(error);
}

/** Maps any error from building, signing or sending a contract call. */
export function toContractCallError(error: unknown, contract: ContractName): ContractCallError {
  if (error instanceof ContractCallError) return error;
  const text = textOf(error);

  // Token (Stellar Asset Contract) failures come before the contract's own codes,
  // because the SAC reports them with its own numbered errors too.
  if (/balance is not sufficient|resulting balance is not within the allowed range/i.test(text)) {
    return new ContractCallError(
      'Not enough balance in your wallet for this payment and its fee.',
      'insufficient-balance',
      { cause: error },
    );
  }
  if (/trustline entry is missing/i.test(text)) {
    return new ContractCallError(
      'Your wallet doesn’t hold this token yet: add a trustline for it first.',
      'insufficient-balance',
      { cause: error },
    );
  }
  if (/account not found/i.test(text)) {
    return new ContractCallError(
      'Your wallet account isn’t funded on this network yet.',
      'unfunded-account',
      { cause: error },
    );
  }

  const match = CONTRACT_ERROR.exec(text);
  if (match) {
    const code = Number(match[1]);
    const messages = contract === 'factory' ? FACTORY_ERROR_MESSAGES : GROUP_ERROR_MESSAGES;
    return new ContractCallError(
      messages[code] ?? `The contract rejected the transaction (error ${code}).`,
      'contract',
      { code, cause: error },
    );
  }

  if (/UserRejected|reject|declin|denied|cancel/i.test(text)) {
    return new ContractCallError('You declined the request in your wallet.', 'wallet-declined', {
      cause: error,
    });
  }

  return new ContractCallError(
    text.replace(/^Error: /, '') || 'The transaction failed.',
    'unknown',
    { cause: error },
  );
}
