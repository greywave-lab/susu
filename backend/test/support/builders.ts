import { Keypair, StrKey } from '@stellar/stellar-sdk';
import { randomBytes } from 'node:crypto';
import type { ChainEvent } from '../../src/domain/chain-event.js';
import type { Circle } from '../../src/domain/circle.js';
import type { Cycle } from '../../src/domain/cycle.js';
import type { Member } from '../../src/domain/member.js';

// Builders for test data, with valid Stellar addresses and sensible defaults.

/** A random, valid Stellar account address (G...). */
export const accountAddress = () => Keypair.random().publicKey();

/** A random, valid Stellar contract address (C...). */
export const contractAddress = () => StrKey.encodeContract(randomBytes(32));

export function aCircle(overrides: Partial<Circle> = {}): Circle {
  return {
    address: contractAddress(),
    factoryAddress: contractAddress(),
    initiatorAddress: accountAddress(),
    tokenAddress: contractAddress(),
    contributionAmount: '1000000000',
    cycleDuration: 604800,
    maxMembers: 5,
    status: 'forming',
    currentCycle: 0,
    memberCount: 1,
    startedAt: null,
    completedAt: null,
    createdLedger: 100,
    createdAt: new Date('2026-12-18T10:00:00Z'),
    firstDue: null,
    inviteOnly: false,
    ...overrides,
  };
}

export function aMember(overrides: Partial<Member> = {}): Member {
  return {
    circleAddress: contractAddress(),
    walletAddress: accountAddress(),
    position: 0,
    stake: '1000000000',
    paidOut: false,
    missedCount: 0,
    joinedAt: new Date('2026-12-18T10:00:00Z'),
    ...overrides,
  };
}

export function aCycle(overrides: Partial<Cycle> = {}): Cycle {
  return {
    circleAddress: contractAddress(),
    number: 1,
    recipientAddress: accountAddress(),
    deadline: new Date('2026-12-25T10:00:00Z'),
    contributions: 0,
    settled: false,
    payout: '0',
    settledAt: null,
    ...overrides,
  };
}

export function aChainEvent(overrides: Partial<ChainEvent> = {}): ChainEvent {
  return {
    contractAddress: contractAddress(),
    circleAddress: null,
    name: 'member_joined',
    ledger: 100,
    ledgerClosedAt: new Date('2026-12-18T10:00:00Z'),
    txHash: randomBytes(32).toString('hex'),
    eventIndex: 0,
    topics: [],
    data: {},
    ...overrides,
  };
}
