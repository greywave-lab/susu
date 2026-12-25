import { Injectable } from '@nestjs/common';
import type { Contribution } from '../../domain/contribution.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ContributionRepository } from '../../repositories/contribution.repository.js';
import { toContribution } from './mappers.js';

@Injectable()
export class PrismaContributionRepository extends ContributionRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listByCycle(circleAddress: string, cycleNumber: number) {
    const rows = await this.prisma.db.contribution.findMany({
      where: { circleAddress, cycleNumber },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toContribution);
  }

  async listByWallet(walletAddress: string) {
    const rows = await this.prisma.db.contribution.findMany({
      where: { walletAddress },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map(toContribution);
  }

  async record(contribution: Contribution) {
    // skipDuplicates makes a repeat of the same (circle, cycle, wallet) a no-op.
    await this.prisma.db.contribution.createMany({ data: [contribution], skipDuplicates: true });
  }
}
