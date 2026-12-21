import { BadRequestException, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { StrKey } from '@stellar/stellar-sdk';
import type { AuthenticatedRequest, SessionUser } from '../session-user.js';

/**
 * The signed-in user and the circle address from the `:address` route
 * param. Guards run before validation pipes, so the param is checked here.
 */
export function circleAndUser(context: ExecutionContext): {
  circleAddress: string;
  user: SessionUser;
} {
  const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
  if (!request.user) {
    // Circle guards must run after SessionGuard; the decorators ensure that.
    throw new UnauthorizedException('Sign in with your wallet first');
  }
  const circleAddress = request.params.address;
  if (typeof circleAddress !== 'string' || !StrKey.isValidContract(circleAddress)) {
    throw new BadRequestException('address must be a Stellar contract address (C...)');
  }
  return { circleAddress, user: request.user };
}
