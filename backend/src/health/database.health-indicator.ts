import { Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';
import { DatabaseHealth } from './database-health.js';

/** How long the database gets to answer before it counts as down. */
export const DATABASE_PING_TIMEOUT_MS = 3000;

/** Terminus indicator: "up" when the database answers in time, "down" otherwise. */
@Injectable()
export class DatabaseHealthIndicator {
  constructor(
    private readonly indicators: HealthIndicatorService,
    private readonly database: DatabaseHealth,
  ) {}

  async isHealthy<const TKey extends string>(key: TKey) {
    const indicator = this.indicators.check(key);
    try {
      await withTimeout(this.database.ping(), DATABASE_PING_TIMEOUT_MS);
      return indicator.up();
    } catch {
      // No error details: the endpoint is public, and the logs carry them.
      return indicator.down({ message: 'database unreachable' });
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
