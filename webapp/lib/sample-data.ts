import type {
  ChainEvent,
  Circle,
  CircleMembership,
  Cycle,
  GroupDetail,
  Invite,
  Member,
  WalletOverview,
} from '@/lib/domain/types';
import { TOKENS } from '@/lib/stellar/tokens';
import type { ActivityService } from '@/services/activity/activity-service';
import type { MembersService } from '@/services/members/members-service';

/**
 * Sample data for the mock services (the default data source until the
 * indexer fills the backend). Same shapes as the backend API, with valid
 * Stellar addresses, and dates relative to `now` so deadlines stay ahead.
 */

const XLM = TOKENS.testnet[0].address;
const USDC = TOKENS.testnet[1].address;

export const SAMPLE_WALLETS = {
  you: 'GDPQYF3TVWJMU5O3XE5OLELR5T5JS2M7JTTSRERAAUFIEMYFNHZKIW34',
  kofi: 'GDCCQHMBSRACCJQXSHDGH7WJCYCVST6VYDOFC4ORHMVD6JRZLI4ZXSSJ',
  amara: 'GB5X6REQAYAK5J3BCIJPCVNYRUE362Q3RBKAZBT32GLSAGGMK3UTJIFY',
  lena: 'GADSWLYWBMMBIJ56HHGTVP7OXCCH7O4NU3SDIJSUUTIA575RYBV5OL4U',
  kwame: 'GBCBFZMEWUBKQEYCA2YXWZSAQAP4LF2Y6HFSRNJAWFHQQ46UHIWSXRFO',
  zuri: 'GAFAYQSH6ZP4SGQNB3DVAYBURMJV7JD2ADWJZ57SRBFQO5R3Y4AUDZ3F',
  esi: 'GBZIO5NAA2YARIXOWSQCS77L4S3F44RHYFCBYAJC4KQPGDCAA5AN2ZWF',
  tunde: 'GAQLZ6RMU3AC4S7QUC4M24FT535KRGPNEZ4MFNCYLIGHONJNJ3KTLGV4',
} as const;

/** The wallet the sample data treats as "you" when no wallet is connected. */
export const DEMO_WALLET = SAMPLE_WALLETS.you;

export const SAMPLE_CIRCLES = {
  /** Active, cycle 2 of 4; you receive this cycle's pot and haven't paid yet. */
  active: 'CALLKM364UICPA2XORWCF6Z76EBSSWB6C6RVAIYBG5DP2B5BRVF2XRAT',
  /** Forming, invite-only, created by you. */
  inviteOnly: 'CB7IKQJQRDCJYSD7DHXYWVKP72TYE2PKVWYWQCMPLKB5AGMAGUIU6QN6',
  /** Forming, open to anyone; you're not a member yet. */
  open: 'CA3OVBLDQXNGEPWK7L43PB4DNZBZUPDUNTY3RP3ZACMCL2E5MOSTOWHI',
  /** Completed: every member received the pot once. */
  completed: 'CD4I7NR4ZUOEZIJFK6YJW3WGC2SG7WWH6ASWQL4IEMGD4WAXQHBC7SAJ',
} as const;

const FACTORY = 'CCV4EAKZ6OR4G67CA36C7OTZW7Z6VAVCPAAXFVZQAIOQ5H27RYSRAFOC';
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK = 7 * 24 * 60 * 60;

export interface SampleData {
  groups: GroupDetail[];
  events: ChainEvent[];
  invites: Record<string, Invite[]>;
}

export function buildSampleData(now: Date = new Date()): SampleData {
  const at = (days: number) => new Date(now.getTime() + days * DAY_MS).toISOString();
  const { you, kofi, amara, lena, kwame, zuri, esi, tunde } = SAMPLE_WALLETS;

  const circle = (
    fields: Partial<Circle> & Pick<Circle, 'address' | 'initiatorAddress'>,
  ): Circle => ({
    factoryAddress: FACTORY,
    tokenAddress: XLM,
    contributionAmount: '500000000',
    cycleDuration: WEEK,
    maxMembers: 4,
    status: 'forming',
    currentCycle: 0,
    memberCount: 0,
    startedAt: null,
    completedAt: null,
    firstDue: null,
    inviteOnly: false,
    createdLedger: 1_200_000,
    createdAt: at(-14),
    ...fields,
  });

  const members = (
    circleAddress: string,
    wallets: string[],
    stake: string,
    overrides: Record<string, Partial<Member>> = {},
  ): Member[] =>
    wallets.map((walletAddress, position) => ({
      circleAddress,
      walletAddress,
      position,
      stake,
      paidOut: false,
      missedCount: 0,
      joinedAt: at(-14 + position),
      ...overrides[walletAddress],
    }));

  // Active: 4 members, 50 XLM weekly. Lena missed cycle 1, so her stake covered it.
  const active = SAMPLE_CIRCLES.active;
  const activeCycles: Cycle[] = [
    {
      circleAddress: active,
      number: 1,
      recipientAddress: kofi,
      deadline: at(-3),
      contributions: 3,
      settled: true,
      payout: '2000000000',
      settledAt: at(-3),
    },
    {
      circleAddress: active,
      number: 2,
      recipientAddress: you,
      deadline: at(4),
      contributions: 2,
      settled: false,
      payout: '0',
      settledAt: null,
    },
  ];

  // Invite-only: created by you, 100 USDC monthly, first contributions due in 10 days.
  const inviteOnly = SAMPLE_CIRCLES.inviteOnly;

  // Open: anyone may join; 25 XLM every 2 weeks, due in 5 days.
  const open = SAMPLE_CIRCLES.open;

  // Completed: 3 members, 20 XLM weekly.
  const completed = SAMPLE_CIRCLES.completed;
  const completedCycles: Cycle[] = [amara, you, zuri].map((recipientAddress, i) => ({
    circleAddress: completed,
    number: i + 1,
    recipientAddress,
    deadline: at(-60 + i * 7),
    contributions: 3,
    settled: true,
    payout: '600000000',
    settledAt: at(-60 + i * 7),
  }));

  const groups: GroupDetail[] = [
    {
      ...circle({
        address: active,
        initiatorAddress: kofi,
        status: 'active',
        currentCycle: 2,
        memberCount: 4,
        startedAt: at(-10),
      }),
      members: members(active, [kofi, you, amara, lena], '500000000', {
        [kofi]: { paidOut: true },
        [lena]: { stake: '0', missedCount: 1 },
      }),
      cycles: activeCycles,
    },
    {
      ...circle({
        address: inviteOnly,
        initiatorAddress: you,
        tokenAddress: USDC,
        contributionAmount: '1000000000',
        cycleDuration: 30 * 24 * 60 * 60,
        maxMembers: 6,
        memberCount: 2,
        firstDue: at(10),
        inviteOnly: true,
        createdAt: at(-2),
      }),
      members: members(inviteOnly, [you, esi], '1000000000'),
      cycles: [],
    },
    {
      ...circle({
        address: open,
        initiatorAddress: kwame,
        contributionAmount: '250000000',
        cycleDuration: 14 * 24 * 60 * 60,
        maxMembers: 5,
        memberCount: 3,
        firstDue: at(5),
        createdAt: at(-4),
      }),
      members: members(open, [kwame, zuri, tunde], '250000000'),
      cycles: [],
    },
    {
      ...circle({
        address: completed,
        initiatorAddress: amara,
        contributionAmount: '200000000',
        maxMembers: 3,
        status: 'completed',
        currentCycle: 3,
        memberCount: 3,
        startedAt: at(-67),
        completedAt: at(-46),
        createdAt: at(-70),
      }),
      members: members(completed, [amara, you, zuri], '0', {
        [amara]: { paidOut: true },
        [you]: { paidOut: true },
        [zuri]: { paidOut: true },
      }),
      cycles: completedCycles,
    },
  ];

  const event = (
    circleAddress: string,
    name: string,
    days: number,
    topics: unknown[],
    data: Record<string, unknown>,
  ): ChainEvent => ({
    contractAddress: circleAddress,
    circleAddress,
    name,
    ledger: 0,
    ledgerClosedAt: at(days),
    txHash: '',
    eventIndex: 0,
    topics,
    data,
  });

  const unordered: ChainEvent[] = [
    // Completed circle (oldest).
    event(completed, 'group_completed', -46, [], { completed_at: at(-46) }),
    // Active circle.
    event(active, 'member_joined', -14, [kofi], { position: 0, stake: '500000000' }),
    event(active, 'member_joined', -13, [you], { position: 1, stake: '500000000' }),
    event(active, 'member_joined', -12, [amara], { position: 2, stake: '500000000' }),
    event(active, 'member_joined', -10, [lena], { position: 3, stake: '500000000' }),
    event(active, 'group_started', -10, [], { member_count: 4, started_at: at(-10) }),
    event(active, 'cycle_started', -10, [1], { recipient: kofi, deadline: at(-3) }),
    event(active, 'contribution_made', -9, [kofi], { cycle: 1, amount: '500000000' }),
    event(active, 'contribution_made', -8, [you], { cycle: 1, amount: '500000000' }),
    event(active, 'contribution_made', -6, [amara], { cycle: 1, amount: '500000000' }),
    event(active, 'stake_slashed', -3, [lena], { cycle: 1, amount: '500000000' }),
    event(active, 'payout_released', -3, [kofi], { cycle: 1, amount: '2000000000' }),
    event(active, 'cycle_started', -3, [2], { recipient: you, deadline: at(4) }),
    event(active, 'contribution_made', -2, [kofi], { cycle: 2, amount: '500000000' }),
    // Open circle.
    event(open, 'member_joined', -4, [kwame], { position: 0, stake: '250000000' }),
    event(open, 'member_joined', -3, [zuri], { position: 1, stake: '250000000' }),
    event(open, 'member_joined', -2, [tunde], { position: 2, stake: '250000000' }),
    // Invite-only circle.
    event(inviteOnly, 'member_joined', -2, [you], { position: 0, stake: '1000000000' }),
    event(inviteOnly, 'member_invited', -2, [esi], {}),
    event(inviteOnly, 'member_invited', -2, [tunde], {}),
    event(inviteOnly, 'member_invited', -2, [zuri], {}),
    event(inviteOnly, 'member_joined', -1, [esi], { position: 1, stake: '1000000000' }),
    // Active circle, latest.
    event(active, 'contribution_made', -1, [amara], { cycle: 2, amount: '500000000' }),
  ];

  // Oldest first, numbered with increasing ledgers, then served newest first like the API.
  const events = unordered
    .map((entry, order) => ({ entry, order }))
    .sort(
      (a, b) => a.entry.ledgerClosedAt.localeCompare(b.entry.ledgerClosedAt) || a.order - b.order,
    )
    .map(({ entry }, i) => {
      const ledger = 1_200_000 + i * 37;
      const txHash = `${ledger.toString(16).padStart(8, '0')}${'a1b2c3d4'.repeat(7)}`;
      return { ...entry, ledger, txHash };
    })
    .reverse();

  const invites: Record<string, Invite[]> = {
    [inviteOnly]: [esi, tunde, zuri].map((walletAddress) => ({
      walletAddress,
      invitedAt: at(-2),
    })),
  };

  return { groups, events, invites };
}

/** A wallet's circles and created circles, as `GET /members/:address` returns them. */
export function overviewFor(groups: GroupDetail[], walletAddress: string): WalletOverview {
  const toCircle = ({ members: _members, cycles: _cycles, ...rest }: GroupDetail): Circle => rest;
  const circles: CircleMembership[] = groups.flatMap((group) => {
    const membership = group.members.find((m) => m.walletAddress === walletAddress);
    return membership ? [{ ...toCircle(group), membership }] : [];
  });
  const createdCircles = groups.filter((g) => g.initiatorAddress === walletAddress).map(toCircle);
  const mine = groups.filter((g) => g.members.some((m) => m.walletAddress === walletAddress));
  return {
    walletAddress,
    profile: null,
    circles,
    createdCircles,
    groupContractIds: [...new Set([...circles, ...createdCircles].map((c) => c.address))],
    reputation: {
      circlesJoined: circles.length,
      circlesCompleted: circles.filter((c) => c.status === 'completed').length,
      // The sample data keeps no per-member contributions, so every settled cycle counts.
      cyclesCompleted: mine.reduce((sum, g) => sum + g.cycles.filter((c) => c.settled).length, 0),
      contributionsMade: mine.reduce((sum, g) => sum + g.cycles.filter((c) => c.settled).length, 0),
      missedPayments: circles.reduce((sum, c) => sum + c.membership.missedCount, 0),
      payoutsReceived: circles.filter((c) => c.membership.paidOut).length,
    },
  };
}

/**
 * The wallet services over the sample data, for the `mock` data source only:
 * the sample circles then come with the sample wallet's own circles and
 * events, so the demo screens agree with each other. With `api`, wallets and
 * activity come from the backend.
 */
export function sampleWalletServices(data: SampleData = buildSampleData()): {
  members: MembersService;
  activity: ActivityService;
} {
  const newest = (events: ChainEvent[]) =>
    [...events].sort((a, b) => b.ledger - a.ledger || b.eventIndex - a.eventIndex);
  return {
    members: { getWallet: async (address) => overviewFor(data.groups, address) },
    activity: {
      listCircleActivity: async (circle, limit = 50) =>
        newest(data.events.filter((e) => e.circleAddress === circle)).slice(0, limit),
      listWalletActivity: async (address, { limit = 50, before } = {}) => {
        const circles = new Set(overviewFor(data.groups, address).groupContractIds);
        return newest(
          data.events.filter(
            (e) =>
              e.circleAddress &&
              circles.has(e.circleAddress) &&
              (before === undefined || e.ledger < before),
          ),
        ).slice(0, limit);
      },
    },
  };
}
