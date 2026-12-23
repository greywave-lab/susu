import { Controller, Get, VERSION_NEUTRAL } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import { HealthCheck, HealthCheckService } from '@nestjs/terminus';
import { NoRateLimit } from '../common/rate-limit/rate-limits.js';
import { healthSchema } from '../docs/api-schemas.js';
import { DatabaseHealthIndicator } from './database.health-indicator.js';

/**
 * GET /health: 200 when the app and its database are up, 503 otherwise.
 * Render polls it (healthCheckPath) before routing traffic to a release and
 * while it runs, so it isn't rate-limited.
 */
@ApiTags('Health')
// Unversioned (/health, not /v1/health): Render's health check path.
@Controller({ path: 'health', version: VERSION_NEUTRAL })
@NoRateLimit()
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: DatabaseHealthIndicator,
  ) {}

  @Get()
  @HealthCheck({ swaggerDocumentation: false })
  @ApiOperation({ summary: 'Liveness and database check' })
  @ApiOkResponse({ description: 'App and database up', standardSchema: healthSchema })
  @ApiServiceUnavailableResponse({
    description: 'Database unreachable',
    standardSchema: healthSchema,
  })
  check() {
    return this.health.check([() => this.database.isHealthy('database')]);
  }
}
