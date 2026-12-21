import { Controller, Get } from '@nestjs/common';
import { Authenticated, CurrentUser } from '../auth/decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { MembersService } from './members.service.js';

/** The signed-in wallet's own circles and profile. */
@Controller('me')
export class MeController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @Authenticated()
  get(@CurrentUser() user: SessionUser) {
    return this.members.getWallet(user.walletAddress);
  }
}
