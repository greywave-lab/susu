import { Injectable, NotFoundException } from '@nestjs/common';
import type { ChainEvent } from '../domain/chain-event.js';
import type { Circle } from '../domain/circle.js';
import type { Cycle } from '../domain/cycle.js';
import type { Member } from '../domain/member.js';
import { ChainEventRepository } from '../repositories/chain-event.repository.js';
import { CircleRepository, type ListCirclesParams } from '../repositories/circle.repository.js';
import { CycleRepository } from '../repositories/cycle.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';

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
  ) {}

  listGroups(params: ListCirclesParams): Promise<Circle[]> {
    return this.circles.list(params);
  }

  async getGroup(address: string): Promise<GroupDetail> {
    const circle = await this.requireCircle(address);
    const [members, cycles] = await Promise.all([
      this.members.listByCircle(address),
      this.cycles.listByCircle(address),
    ]);
    return { ...circle, members, cycles };
  }

  async getActivity(address: string, limit: number): Promise<ChainEvent[]> {
    await this.requireCircle(address);
    return this.events.listByCircle(address, limit);
  }

  private async requireCircle(address: string): Promise<Circle> {
    const circle = await this.circles.findByAddress(address);
    if (!circle) throw new NotFoundException(`Circle ${address} not found`);
    return circle;
  }
}
