import { Injectable } from '@nestjs/common';
import type { ChainEvent } from '../domain/chain-event.js';
import type { Circle } from '../domain/circle.js';
import type { Contribution } from '../domain/contribution.js';
import type { Member } from '../domain/member.js';
import { type ProfileView, ProfileViews } from '../profile/profile-views.js';
import { ChainEventRepository } from '../repositories/chain-event.repository.js';
import { CircleRepository } from '../repositories/circle.repository.js';
import { ContributionRepository } from '../repositories/contribution.repository.js';
import { CycleRepository } from '../repositories/cycle.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';
import { UserRepository } from '../repositories/user.repository.js';

export interface CircleMembership extends Circle {
  membership: Member;
}

/** A wallet's track record, from the mirrored contract state. */
export interface Reputation {
  /** Circles the wallet is a member of. */
  circlesJoined: number;
  /** Of those, circles that ran to completion. */
  circlesCompleted: number;
  /** Settled cycles the wallet paid into. */
  cyclesCompleted: number;
  /** Contributions paid, in all circles. */
  contributionsMade: number;
  /** Cycles the wallet failed to pay for (each covered from its stake). */
  missedPayments: number;
  /** Circles that paid the wallet its pot. */
  payoutsReceived: number;
}

export interface WalletOverview {
  walletAddress: string;
  /** Null until the wallet signs in or sets a profile. */
  profile: ProfileView | null;
  /** Circles the wallet is a member of, with its standing in each. */
  circles: CircleMembership[];
  /** Circles the wallet created, newest first. */
  createdCircles: Circle[];
  /** Every group contract the wallet belongs to or created, newest first. */
  groupContractIds: string[];
  reputation: Reputation;
}

export interface ActivityQuery {
  limit: number;
  /** Only events from ledgers before this one (paging back). */
  before?: number;
}

const newestFirst = (a: Circle, b: Circle) => b.createdAt.getTime() - a.createdAt.getTime();

/** Read-only queries about a wallet's circles. */
@Injectable()
export class MembersService {
  constructor(
    private readonly circles: CircleRepository,
    private readonly members: MemberRepository,
    private readonly users: UserRepository,
    private readonly cycles: CycleRepository,
    private readonly contributions: ContributionRepository,
    private readonly events: ChainEventRepository,
    private readonly views: ProfileViews,
  ) {}

  async getWallet(walletAddress: string): Promise<WalletOverview> {
    const [user, memberships, createdCircles, contributions] = await Promise.all([
      this.users.findByWallet(walletAddress),
      this.members.listByWallet(walletAddress),
      this.circles.listByInitiator(walletAddress),
      this.contributions.listByWallet(walletAddress),
    ]);

    const joined = await this.circles.listByAddresses(memberships.map((m) => m.circleAddress));
    const byAddress = new Map(joined.map((circle) => [circle.address, circle]));
    const circles = memberships.flatMap((membership) => {
      const circle = byAddress.get(membership.circleAddress);
      return circle ? [{ ...circle, membership }] : [];
    });

    return {
      walletAddress,
      profile: this.views.presentOrNull(user),
      circles,
      createdCircles,
      groupContractIds: groupContractIds(circles, createdCircles),
      reputation: {
        circlesJoined: circles.length,
        circlesCompleted: circles.filter((c) => c.status === 'completed').length,
        cyclesCompleted: await this.settledCyclesPaidInto(contributions),
        contributionsMade: contributions.length,
        missedPayments: circles.reduce((sum, c) => sum + c.membership.missedCount, 0),
        payoutsReceived: circles.filter((c) => c.membership.paidOut).length,
      },
    };
  }

  /** Events of every circle the wallet belongs to or created, newest first. */
  async getActivity(walletAddress: string, query: ActivityQuery): Promise<ChainEvent[]> {
    const { groupContractIds } = await this.circlesOf(walletAddress);
    return this.events.listByCircles(groupContractIds, query.limit, query.before);
  }

  private async circlesOf(walletAddress: string) {
    const [memberships, createdCircles] = await Promise.all([
      this.members.listByWallet(walletAddress),
      this.circles.listByInitiator(walletAddress),
    ]);
    const joined = await this.circles.listByAddresses(memberships.map((m) => m.circleAddress));
    return { groupContractIds: groupContractIds(joined, createdCircles) };
  }

  /** How many of the cycles the wallet paid into have been settled. */
  private async settledCyclesPaidInto(contributions: Contribution[]): Promise<number> {
    const circleAddresses = [...new Set(contributions.map((c) => c.circleAddress))];
    const cyclesByCircle = await Promise.all(
      circleAddresses.map((address) => this.cycles.listByCircle(address)),
    );
    const settled = new Set(
      cyclesByCircle
        .flat()
        .flatMap((cycle) => (cycle.settled ? [`${cycle.circleAddress}:${cycle.number}`] : [])),
    );
    return contributions.filter((c) => settled.has(`${c.circleAddress}:${c.cycleNumber}`)).length;
  }
}

/** Addresses of these circles, deduplicated, newest first. */
function groupContractIds(...lists: Circle[][]): string[] {
  const unique = new Map(lists.flat().map((circle) => [circle.address, circle]));
  return [...unique.values()].sort(newestFirst).map((circle) => circle.address);
}
