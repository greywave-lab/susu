import { Injectable } from '@nestjs/common';
import type { UserProfile } from '../../domain/user.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { UserRepository } from '../../repositories/user.repository.js';
import { toUser } from './mappers.js';

@Injectable()
export class PrismaUserRepository extends UserRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByWallet(walletAddress: string) {
    const row = await this.prisma.db.user.findUnique({ where: { walletAddress } });
    return row ? toUser(row) : null;
  }

  async upsert({ walletAddress, displayName, avatarPath }: UserProfile) {
    // `undefined` fields are left unchanged; `null` clears them.
    const fields = { displayName, avatarPath };
    const row = await this.prisma.db.user.upsert({
      where: { walletAddress },
      create: { walletAddress, ...fields },
      update: fields,
    });
    return toUser(row);
  }
}
