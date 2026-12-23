import { Injectable } from '@nestjs/common';
import type { IndexerCursor } from '../../domain/indexer-cursor.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { IndexerCursorRepository } from '../../repositories/indexer-cursor.repository.js';

@Injectable()
export class PrismaIndexerCursorRepository extends IndexerCursorRepository {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async get(stream: string) {
    const row = await this.prisma.db.indexerCursor.findUnique({ where: { stream } });
    return row ? { stream: row.stream, cursor: row.cursor, lastLedger: row.lastLedger } : null;
  }

  async save({ stream, cursor, lastLedger }: IndexerCursor) {
    await this.prisma.db.indexerCursor.upsert({
      where: { stream },
      create: { stream, cursor, lastLedger },
      update: { cursor, lastLedger },
    });
  }
}
