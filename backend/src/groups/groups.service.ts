import { Injectable, NotFoundException } from '@nestjs/common';
import type { ChainEvent } from '../domain/chain-event.js';
import type { Circle } from '../domain/circle.js';
import type { Cycle } from '../domain/cycle.js';
import type { Member } from '../domain/member.js';
import { ChainEventRepository } from '../repositories/chain-event.repository.js';
import { CircleRepository, type ListCirclesParams } from '../repositories/circle.repository.js';
import { CycleRepository } from '../repositories/cycle.repository.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';

/** An active invitation to an invite-only circle, as the API returns it. */
export interface InviteView {
  walletAddress: string;
  invitedAt: Date;
}

export interface GroupDetail extends Circle {
  members: Member[];
  cycles: Cycle[];
}

/** Read-only queries about circles. Depends only on repository interfaces. */
@Injectable()
export class GroupsService {
  constructor(
    private readonly circles: CircleRepository,
    private readonly members: MemberRepository,
    private readonly cycles: CycleRepository,
    private readonly events: ChainEventRepository,
    private readonly invites: InviteRepository,
  ) {}

  /** The public list: invite-only circles are left out. */
  listGroups(params: ListCirclesParams): Promise<Circle[]> {
    return this.circles.list({ ...params, includeInviteOnly: false });
  }

  async getGroup(address: string): Promise<GroupDetail> {
    const circle = await this.requireCircle(address);
    const [members, cycles] = await Promise.all([
      this.members.listByCircle(address),
      this.cycles.listByCircle(address),
    ]);
    return { ...circle, members, cycles };
  }

  /** The circle's members, in rotation order. */
  async getMembers(address: string): Promise<Member[]> {
    await this.requireCircle(address);
    return this.members.listByCircle(address);
  }

  /** The circle's cycles so far, oldest first. */
  async getCycles(address: string): Promise<Cycle[]> {
    await this.requireCircle(address);
    return this.cycles.listByCircle(address);
  }

  async getActivity(address: string, limit: number): Promise<ChainEvent[]> {
    await this.requireCircle(address);
    return this.events.listByCircle(address, limit);
  }

  /** Wallets currently invited to the circle (none for open circles). */
  async getInvites(address: string): Promise<InviteView[]> {
    await this.requireCircle(address);
    const invites = await this.invites.listActive(address);
    return invites.map(({ walletAddress, invitedAt }) => ({ walletAddress, invitedAt }));
  }

  private async requireCircle(address: string): Promise<Circle> {
    const circle = await this.circles.findByAddress(address);
    if (!circle) throw new NotFoundException(`Circle ${address} not found`);
    return circle;
  }
}
