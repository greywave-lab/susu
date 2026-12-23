import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { Transactor } from '../../repositories/transactor.js';

@Injectable()
export class PrismaTransactor extends Transactor {
  constructor(private readonly prisma: PrismaService) {
    super();
  }

  run<T>(work: () => Promise<T>) {
    return this.prisma.runInTransaction(work);
  }
}
