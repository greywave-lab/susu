import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { RATE_LIMITS } from './auth/auth.constants.js';
import { AuthModule } from './auth/auth.module.js';
import { GroupsModule } from './groups/groups.module.js';
import { HealthModule } from './health/health.module.js';
import { MembersModule } from './members/members.module.js';

/**
 * Everything served over HTTP: routes, auth, rate limiting and the health
 * check. Storage comes
 * from whichever persistence module the app imports (Prisma in AppModule,
 * in-memory fakes in the e2e tests).
 */
@Module({
  imports: [
    ThrottlerModule.forRoot([{ name: 'default', ...RATE_LIMITS.default }]),
    AuthModule,
    GroupsModule,
    MembersModule,
    HealthModule,
  ],
  // Rate-limits every route by client IP; @Throttle tightens specific routes.
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class ApiModule {}
