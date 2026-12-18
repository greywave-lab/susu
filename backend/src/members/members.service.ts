import { Injectable } from '@nestjs/common';
import type { Circle } from '../domain/circle.js';
import type { Member } from '../domain/member.js';
import type { User } from '../domain/user.js';
import { CircleRepository } from '../repositories/circle.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';
import { UserRepository } from '../repositories/user.repository.js';

export interface CircleMembership extends Circle {
  membership: Member;
}

export interface WalletOverview {
  walletAddress: string;
  /** Null until the wallet signs in or sets a profile. */
  profile: User | null;
  /** Circles the wallet is a member of, with its standing in each. */
  circles: CircleMembership[];
  /** Circles the wallet created, newest first. */
  createdCircles: Circle[];
}

/** Read-only queries about a wallet's circles. */
@Injectable()
export class MembersService {
  constructor(
    private readonly circles: CircleRepository,
    private readonly members: MemberRepository,
    private readonly users: UserRepository,
  ) {}

  async getWallet(walletAddress: string): Promise<WalletOverview> {
    const [profile, memberships, createdCircles] = await Promise.all([
      this.users.findByWallet(walletAddress),
      this.members.listByWallet(walletAddress),
      this.circles.listByInitiator(walletAddress),
    ]);

    const joined = await this.circles.listByAddresses(memberships.map((m) => m.circleAddress));
    const byAddress = new Map(joined.map((circle) => [circle.address, circle]));
    const circles = memberships.flatMap((membership) => {
      const circle = byAddress.get(membership.circleAddress);
      return circle ? [{ ...circle, membership }] : [];
    });

    return { walletAddress, profile, circles, createdCircles };
  }
}
