import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InviteRepository } from '../../repositories/invite.repository.js';
import { toCircleInvite } from './mappers.js';

@Injectable()
export class PrismaInviteRepository extends InviteRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listActive(circleAddress: string) {
    const rows = await this.prisma.db.circleInvite.findMany({
      where: { circleAddress, revokedAt: null },
      orderBy: { invitedAt: 'asc' },
    });
    return rows.map(toCircleInvite);
  }

  async invite(circleAddress: string, walletAddress: string, at: Date) {
    await this.prisma.db.circleInvite.upsert({
      where: { circleAddress_walletAddress: { circleAddress, walletAddress } },
      create: { circleAddress, walletAddress, invitedAt: at },
      update: { invitedAt: at, revokedAt: null },
    });
  }

  async revoke(circleAddress: string, walletAddress: string, at: Date) {
    await this.prisma.db.circleInvite.updateMany({
      where: { circleAddress, walletAddress, revokedAt: null },
      data: { revokedAt: at },
    });
  }
}
