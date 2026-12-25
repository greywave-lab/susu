import { Injectable } from '@nestjs/common';
import type { ChainEvent } from '../../domain/chain-event.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ChainEventRepository } from '../../repositories/chain-event.repository.js';
import { toChainEvent } from './mappers.js';

@Injectable()
export class PrismaChainEventRepository extends ChainEventRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listByCircle(circleAddress: string, limit: number) {
    const rows = await this.prisma.db.chainEvent.findMany({
      where: { circleAddress },
      orderBy: [{ ledger: 'desc' }, { eventIndex: 'desc' }],
      take: limit,
    });
    return rows.map(toChainEvent);
  }

  async listByCircles(circleAddresses: string[], limit: number, beforeLedger?: number) {
    if (circleAddresses.length === 0) return [];
    const rows = await this.prisma.db.chainEvent.findMany({
      where: {
        circleAddress: { in: circleAddresses },
        ...(beforeLedger === undefined ? {} : { ledger: { lt: beforeLedger } }),
      },
      orderBy: [{ ledger: 'desc' }, { eventIndex: 'desc' }],
      take: limit,
    });
    return rows.map(toChainEvent);
  }

  async record(event: ChainEvent) {
    // The unique (contract, ledger, tx, index) key turns a repeat into a no-op.
    const { count } = await this.prisma.db.chainEvent.createMany({
      data: [
        {
          ...event,
          topics: event.topics as Prisma.InputJsonValue,
          data: event.data as Prisma.InputJsonValue,
        },
      ],
      skipDuplicates: true,
    });
    return count === 1;
  }
}
