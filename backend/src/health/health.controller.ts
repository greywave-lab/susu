import { Controller, Get } from '@nestjs/common';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { SkipThrottle } from '@nestjs/throttler';
import { DatabaseHealthIndicator } from './database.health-indicator.js';

/**
 * GET /health: 200 when the app and its database are up, 503 otherwise.
 * Render polls it (healthCheckPath) before routing traffic to a release and
 * while it runs, so it isn't rate-limited.
 */
@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get()
  @HealthCheck({ swaggerDocumentation: false })
  check() {
    return this.health.check([() => this.database.isHealthy('database')]);
  }
}
