import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';
import type { Env } from '../config/env.schema.js';
import { connectionOptions } from './connection-options.js';

/**
 * Prisma Client, connected through DATABASE_URL (the pooled connection on
 * Supabase). Only the Prisma repositories use this directly. A `?schema=`
 * parameter in the URL picks the Postgres schema, as it does for migrations.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService<Env, true>) {
    const { connectionString, schema } = connectionOptions(
      config.get('DATABASE_URL', { infer: true }),
    );
    super({ adapter: new PrismaPg({ connectionString }, { schema }) });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
