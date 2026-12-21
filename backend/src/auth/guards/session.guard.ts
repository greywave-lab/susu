import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { SESSION_COOKIE } from '../auth.constants.js';
import { SessionService } from '../session.service.js';
import type { AuthenticatedRequest } from '../session-user.js';

/** Lets the request through only with a valid session cookie, and sets `request.user`. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly sessions: SessionService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const cookies = request.cookies as Record<string, string> | undefined;
    const user = await this.sessions.verify(cookies?.[SESSION_COOKIE]);
    if (!user) {
      throw new UnauthorizedException('Sign in with your wallet first');
    }
    request.user = user;
    return true;
  }
}
