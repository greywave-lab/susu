import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { type Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { Env } from '../config/env.schema.js';
import { connectionOptions } from './connection-options.js';

/**
 * Prisma Client, connected through DATABASE_URL (the pooled connection on
 * Supabase). Only the Prisma repositories use this directly. A `?schema=`
 * parameter in the URL picks the Postgres schema, as it does for migrations.
 *
 * Repositories query through `db`, which is the open transaction's client
 * inside `runInTransaction` and this client otherwise, so the same repository
 * code works both in and out of a transaction.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly transaction = new AsyncLocalStorage<Prisma.TransactionClient>();
  // The client as callers see it. Prisma resolves models through a Proxy, so
  // `this` inside a getter can be the bare target, without the models.
  private readonly client: Prisma.TransactionClient;

  constructor(config: ConfigService<Env, true>) {
    const { connectionString, schema } = connectionOptions(
      config.get('DATABASE_URL', { infer: true }),
    );
    super({ adapter: new PrismaPg({ connectionString }, { schema }) });
    this.client = this;
  }

  /** The current transaction's client, or this client outside a transaction. */
  get db(): Prisma.TransactionClient {
    return this.transaction.getStore() ?? this.client;
  }

  /** Runs `work` in one transaction. A nested call joins the outer transaction. */
  runInTransaction<T>(work: () => Promise<T>): Promise<T> {
    if (this.transaction.getStore()) return work();
    return this.$transaction((tx) => this.transaction.run(tx, work), { timeout: 30_000 });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
