import { Injectable } from '@nestjs/common';
import type { Cycle } from '../../domain/cycle.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CycleRepository } from '../../repositories/cycle.repository.js';
import { toCycle } from './mappers.js';

@Injectable()
export class PrismaCycleRepository extends CycleRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listByCircle(circleAddress: string) {
    const rows = await this.prisma.cycle.findMany({
      where: { circleAddress },
      orderBy: { number: 'asc' },
    });
    return rows.map(toCycle);
  }

  async upsert(cycle: Cycle) {
    const data = {
      recipientAddress: cycle.recipientAddress,
      deadline: cycle.deadline,
      contributions: cycle.contributions,
      settled: cycle.settled,
      payout: cycle.payout,
      settledAt: cycle.settledAt,
    };
    await this.prisma.cycle.upsert({
      where: {
        circleAddress_number: { circleAddress: cycle.circleAddress, number: cycle.number },
      },
      create: { circleAddress: cycle.circleAddress, number: cycle.number, ...data },
      update: data,
    });
  }
}
