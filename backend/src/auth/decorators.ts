import {
  applyDecorators,
  createParamDecorator,
  type ExecutionContext,
  UseGuards,
} from '@nestjs/common';
import { CircleInitiatorGuard } from './guards/circle-initiator.guard.js';
import { CircleMemberGuard } from './guards/circle-member.guard.js';
import { SessionGuard } from './guards/session.guard.js';
import type { AuthenticatedRequest, SessionUser } from './session-user.js';

/** Requires a signed-in wallet. */
export const Authenticated = () => applyDecorators(UseGuards(SessionGuard));

/** Requires a signed-in wallet that is a member of the circle in the `:address` param. */
export const CircleMembersOnly = () => applyDecorators(UseGuards(SessionGuard, CircleMemberGuard));

/** Requires a signed-in wallet that created the circle in the `:address` param. */
export const CircleInitiatorOnly = () =>
  applyDecorators(UseGuards(SessionGuard, CircleInitiatorGuard));

/** The signed-in user. Use on routes guarded by one of the decorators above. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): SessionUser => {
    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new Error('CurrentUser used on a route without a session guard');
    return user;
  },
);
