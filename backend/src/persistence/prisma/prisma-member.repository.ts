import { Injectable } from '@nestjs/common';
import type { Member } from '../../domain/member.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { MemberRepository } from '../../repositories/member.repository.js';
import { connectUser, toMember } from './mappers.js';

@Injectable()
export class PrismaMemberRepository extends MemberRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async listByCircle(circleAddress: string) {
    const rows = await this.prisma.db.member.findMany({
      where: { circleAddress },
      orderBy: { position: 'asc' },
    });
    return rows.map(toMember);
  }

  async listByWallet(walletAddress: string) {
    const rows = await this.prisma.db.member.findMany({ where: { walletAddress } });
    return rows.map(toMember);
  }

  async upsert(member: Member) {
    const data = {
      position: member.position,
      stake: member.stake,
      paidOut: member.paidOut,
      missedCount: member.missedCount,
      joinedAt: member.joinedAt,
    };
    await this.prisma.db.member.upsert({
      where: {
        circleAddress_walletAddress: {
          circleAddress: member.circleAddress,
          walletAddress: member.walletAddress,
        },
      },
      create: {
        ...data,
        circle: { connect: { address: member.circleAddress } },
        user: connectUser(member.walletAddress),
      },
      update: data,
    });
  }

  async remove(circleAddress: string, walletAddress: string) {
    await this.prisma.db.member.deleteMany({ where: { circleAddress, walletAddress } });
  }
}
