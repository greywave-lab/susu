import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthSettings } from './auth.settings.js';
import { ChallengeService } from './challenge.service.js';
import { CircleInitiatorGuard } from './guards/circle-initiator.guard.js';
import { CircleMemberGuard } from './guards/circle-member.guard.js';
import { SessionGuard } from './guards/session.guard.js';
import { SessionService } from './session.service.js';

/**
 * Wallet sign-in and the guards other modules use to protect routes.
 * Global, so any controller can use the decorators in `decorators.ts`.
 */
@Global()
@Module({
  // The secret is passed per call from AuthSettings, not registered here.
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthSettings,
    AuthService,
    ChallengeService,
    SessionService,
    SessionGuard,
    CircleMemberGuard,
    CircleInitiatorGuard,
  ],
  exports: [AuthSettings, SessionService, SessionGuard, CircleMemberGuard, CircleInitiatorGuard],
})
export class AuthModule {}
