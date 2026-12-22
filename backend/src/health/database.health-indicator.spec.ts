import { HealthIndicatorService } from '@nestjs/terminus';
import { FakeDatabaseHealth } from '../../test/support/in-memory.repositories.js';
import { DatabaseHealth } from './database-health.js';
import { DATABASE_PING_TIMEOUT_MS, DatabaseHealthIndicator } from './database.health-indicator.js';

describe('DatabaseHealthIndicator', () => {
  let database: FakeDatabaseHealth;
  let indicator: DatabaseHealthIndicator;

  beforeEach(() => {
    database = new FakeDatabaseHealth();
    indicator = new DatabaseHealthIndicator(new HealthIndicatorService(), database);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is up when the database answers', async () => {
    expect(await indicator.isHealthy('database')).toEqual({ database: { status: 'up' } });
  });

  it('is down, without error details, when the database fails', async () => {
    database.up = false;

    expect(await indicator.isHealthy('database')).toEqual({
      database: { status: 'down', message: 'database unreachable' },
    });
  });

  it('is down when the database does not answer in time', async () => {
    vi.useFakeTimers();
    const hanging = new (class extends DatabaseHealth {
      ping = () => new Promise<void>(() => {});
    })();
    indicator = new DatabaseHealthIndicator(new HealthIndicatorService(), hanging);

    const result = indicator.isHealthy('database');
    await vi.advanceTimersByTimeAsync(DATABASE_PING_TIMEOUT_MS);

    expect(await result).toEqual({
      database: { status: 'down', message: 'database unreachable' },
    });
  });
});
