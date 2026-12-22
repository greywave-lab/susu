import { Injectable } from '@nestjs/common';
import { DatabaseHealth } from '../../health/database-health.js';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class PrismaDatabaseHealth extends DatabaseHealth {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async ping() {
    await this.prisma.$queryRaw`SELECT 1`;
  }
}
