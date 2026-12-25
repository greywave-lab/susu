import { describe, expect, it } from 'vitest';
import { ContractCallError, toContractCallError } from '@/lib/contracts/errors';

const simulationFailure = (code: number) =>
  new Error(
    `Transaction simulation failed: "HostError: Error(Contract, #${code})\n\nEvent log (newest first):\n..."`,
  );

describe('toContractCallError', () => {
  it('maps group contract codes to messages', () => {
    const error = toContractCallError(simulationFailure(10), 'group');
    expect(error).toBeInstanceOf(ContractCallError);
    expect(error.kind).toBe('contract');
    expect(error.code).toBe(10);
    expect(error.message).toMatch(/invite-only/);
  });

  it('maps factory codes by the contract that was called', () => {
    expect(toContractCallError(simulationFailure(1), 'factory').message).toMatch(/paused/);
    expect(toContractCallError(simulationFailure(1), 'group').message).toMatch(/limits/);
  });

  it('falls back to the code for unknown contract errors', () => {
    expect(toContractCallError(simulationFailure(99), 'group').message).toBe(
      'The contract rejected the transaction (error 99).',
    );
  });

  it('recognises token balance and trustline failures', () => {
    const balance = toContractCallError(
      new Error('HostError: Error(Contract, #10) "balance is not sufficient to spend"'),
      'group',
    );
    expect(balance.kind).toBe('insufficient-balance');
    expect(toContractCallError(new Error('trustline entry is missing'), 'group').kind).toBe(
      'insufficient-balance',
    );
  });

  it('recognises an unfunded account', () => {
    expect(toContractCallError(new Error('Account not found: G…'), 'factory').kind).toBe(
      'unfunded-account',
    );
  });

  it('recognises a wallet that declined, including the kit’s plain error objects', () => {
    const declined = toContractCallError(
      { code: -4, message: 'The user rejected this request.' },
      'group',
    );
    expect(declined.kind).toBe('wallet-declined');
    expect(declined.message).toBe('You declined the request in your wallet.');
  });

  it('keeps other messages and passes ContractCallErrors through', () => {
    expect(toContractCallError(new Error('socket hang up'), 'group').message).toBe(
      'socket hang up',
    );
    const original = new ContractCallError('Connect a wallet first.', 'no-wallet');
    expect(toContractCallError(original, 'group')).toBe(original);
  });
});
