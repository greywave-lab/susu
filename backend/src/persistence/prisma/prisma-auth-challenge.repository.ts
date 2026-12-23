import { Injectable } from '@nestjs/common';
import type { AuthChallenge } from '../../domain/auth-challenge.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthChallengeRepository } from '../../repositories/auth-challenge.repository.js';

@Injectable()
export class PrismaAuthChallengeRepository extends AuthChallengeRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async create({ nonce, walletAddress, expiresAt }: AuthChallenge) {
    await this.prisma.db.authChallenge.create({ data: { nonce, walletAddress, expiresAt } });
  }

  async consume(nonce: string, walletAddress: string, now: Date) {
    // A single conditional UPDATE, so two concurrent requests with the same
    // signed challenge can't both succeed.
    const { count } = await this.prisma.db.authChallenge.updateMany({
      where: { nonce, walletAddress, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    return count === 1;
  }

  async deleteExpired(now: Date) {
    const { count } = await this.prisma.db.authChallenge.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    return count;
  }
}
