import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module.js';
import { ApiThrottlerGuard } from './common/rate-limit/api-throttler.guard.js';
import { throttlers } from './common/rate-limit/rate-limits.js';
import type { Env } from './config/env.schema.js';
import { GroupsModule } from './groups/groups.module.js';
import { HealthModule } from './health/health.module.js';
import { LiveModule } from './live/live.module.js';
import { MembersModule } from './members/members.module.js';
import { ProfileModule } from './profile/profile.module.js';

/**
 * Everything served over HTTP: routes, auth, profiles, live updates (SSE),
 * rate limiting and the health check. Storage comes from whichever persistence module the app imports
 * (Prisma in AppModule, in-memory fakes in the e2e tests).
 */
@Module({
  imports: [
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({ throttlers: throttlers(config) }),
    }),
    AuthModule,
    ProfileModule,
    GroupsModule,
    MembersModule,
    LiveModule,
    HealthModule,
  ],
  // Rate-limits every route by client IP (see common/rate-limit); @RateLimit
  // adds a stricter named limit to specific routes.
  providers: [{ provide: APP_GUARD, useClass: ApiThrottlerGuard }],
})
export class ApiModule {}
