import { Injectable } from '@nestjs/common';
import type { Circle } from '../../domain/circle.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CircleRepository, type ListCirclesParams } from '../../repositories/circle.repository.js';
import { circleData, connectUser, toCircle } from './mappers.js';

@Injectable()
export class PrismaCircleRepository extends CircleRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async findByAddress(address: string) {
    const row = await this.prisma.circle.findUnique({ where: { address } });
    return row ? toCircle(row) : null;
  }

  async list({ limit, offset }: ListCirclesParams) {
    const rows = await this.prisma.circle.findMany({
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    });
    return rows.map(toCircle);
  }

  async listByInitiator(walletAddress: string) {
    const rows = await this.prisma.circle.findMany({
      where: { initiatorAddress: walletAddress },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map(toCircle);
  }

  async listByAddresses(addresses: string[]) {
    if (addresses.length === 0) return [];
    const rows = await this.prisma.circle.findMany({ where: { address: { in: addresses } } });
    return rows.map(toCircle);
  }

  async upsert(circle: Circle) {
    const data = circleData(circle);
    await this.prisma.circle.upsert({
      where: { address: circle.address },
      create: { address: circle.address, ...data, initiator: connectUser(circle.initiatorAddress) },
      update: { ...data, initiator: connectUser(circle.initiatorAddress) },
    });
  }
}
