import { vi } from 'vitest';
import type { HttpWriteClient } from '@/lib/api/http-client';
import type { ChainEvent, CircleMembership, UserProfile, WalletOverview } from '@/lib/domain/types';
import type { ActivityService } from '@/services/activity/activity-service';
import type { MembersService } from '@/services/members/members-service';
import type { ProfileService } from '@/services/profile/profile-service';

/** Fixtures for the profile and activity screens and their services. */

export const PROFILE_WALLET = 'GDMVDJJ5DS6LR4AV3ZLFWDIGGFRIJIRWY6JJXPYEO2F2SW4CD5XIIQED';
export const OTHER_WALLET = 'GA5TBSBGERHVMEFBJGEM3KYMRLWO73Y2QRAV6P66GPEBOJ5ZMJUT7LLY';
export const PROFILE_CIRCLE = 'CCCBNKFF2EATMAPVLLTW2GV6OBNXSMM72DLCXZC42XDH46MW7N525XP3';
export const CREATED_CIRCLE = 'CB3EVVSL4R34INWALP4P4QJO5QLY4XKKSOY3AQ63LJFU5IIYUUO3YV5P';
export const XLM = 'CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC';
export const TX_HASH = 'f748a72c0aa1e58c4b3c7d1e9f2a6b5c8d0e1f2a3b4c5d6e7f8091a2b3c4d5e6';

export function profileFixture(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    walletAddress: PROFILE_WALLET,
    displayName: 'Ada',
    avatarPath: null,
    avatarUrl: null,
    createdAt: '2026-12-20T10:00:00.000Z',
    updatedAt: '2026-12-20T10:00:00.000Z',
    ...overrides,
  };
}

function membershipCircle(address: string, initiator: string): CircleMembership {
  return {
    address,
    factoryAddress: 'CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH',
    initiatorAddress: initiator,
    tokenAddress: XLM,
    contributionAmount: '500000000',
    cycleDuration: 604800,
    maxMembers: 3,
    status: 'active',
    currentCycle: 2,
    memberCount: 3,
    startedAt: '2026-12-21T10:00:00.000Z',
    completedAt: null,
    firstDue: null,
    inviteOnly: false,
    createdLedger: 6406142,
    createdAt: '2026-12-21T09:00:00.000Z',
    membership: {
      circleAddress: address,
      walletAddress: PROFILE_WALLET,
      position: 0,
      stake: '500000000',
      paidOut: true,
      missedCount: 1,
      joinedAt: '2026-12-21T09:30:00.000Z',
    },
  };
}

export function overviewFixture(overrides: Partial<WalletOverview> = {}): WalletOverview {
  const joined = membershipCircle(PROFILE_CIRCLE, OTHER_WALLET);
  const { membership: _membership, ...created } = membershipCircle(CREATED_CIRCLE, PROFILE_WALLET);
  return {
    walletAddress: PROFILE_WALLET,
    profile: profileFixture(),
    circles: [joined],
    createdCircles: [created],
    groupContractIds: [CREATED_CIRCLE, PROFILE_CIRCLE],
    reputation: {
      circlesJoined: 1,
      circlesCompleted: 0,
      cyclesCompleted: 4,
      contributionsMade: 5,
      missedPayments: 1,
      payoutsReceived: 1,
    },
    ...overrides,
  };
}

export function eventFixture(overrides: Partial<ChainEvent> = {}): ChainEvent {
  return {
    contractAddress: PROFILE_CIRCLE,
    circleAddress: PROFILE_CIRCLE,
    name: 'contribution_made',
    ledger: 6406200,
    ledgerClosedAt: '2026-12-22T10:00:00.000Z',
    txHash: TX_HASH,
    eventIndex: 0,
    topics: [PROFILE_WALLET],
    data: { amount: '500000000', cycle: 1 },
    ...overrides,
  };
}

/** An HttpWriteClient whose every verb is a vi.fn, resolving to `value` unless overridden. */
export function fakeHttp(value: unknown = undefined): {
  [K in keyof HttpWriteClient]: ReturnType<typeof vi.fn>;
} & HttpWriteClient {
  return {
    get: vi.fn().mockResolvedValue(value),
    post: vi.fn().mockResolvedValue(value),
    patch: vi.fn().mockResolvedValue(value),
    delete: vi.fn().mockResolvedValue(value),
  } as never;
}

/** A members service answering every wallet with `overview` (re-addressed). */
export function fakeMembers(overview: WalletOverview = overviewFixture()): MembersService {
  return { getWallet: async (walletAddress) => ({ ...overview, walletAddress }) };
}

/** An activity service serving `events` for wallets and circles alike. */
export function fakeActivity(events: ChainEvent[] = [eventFixture()]): ActivityService {
  return {
    listCircleActivity: async (circle) => events.filter((e) => e.circleAddress === circle),
    listWalletActivity: async () => events,
  };
}

/** A profile service over `overview`, with each write a vi.fn. */
export function fakeProfile(overview: WalletOverview = overviewFixture()) {
  const service = {
    getMe: vi.fn(async () => overview),
    updateDisplayName: vi.fn(async (displayName: string | null) =>
      profileFixture({ ...overview.profile, displayName }),
    ),
    uploadAvatar: vi.fn(async () =>
      profileFixture({
        ...overview.profile,
        avatarPath: `avatars/${PROFILE_WALLET}/a.png`,
        avatarUrl: 'https://storage.example/avatars/a.png',
      }),
    ),
    removeAvatar: vi.fn(async () =>
      profileFixture({ ...overview.profile, avatarPath: null, avatarUrl: null }),
    ),
  } satisfies ProfileService;
  return service;
}
