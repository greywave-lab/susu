import { Controller, Get } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Authenticated, CurrentUser } from '../auth/decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { SESSION_AUTH } from '../docs/api-docs.js';
import { errorSchema, walletOverviewSchema } from '../docs/api-schemas.js';
import { MembersService } from './members.service.js';

/** The signed-in wallet's own circles and profile. */
@ApiTags('Members')
@Controller('me')
export class MeController {
  constructor(private readonly members: MembersService) {}

  @Get()
  @Authenticated()
  @ApiCookieAuth(SESSION_AUTH)
  @ApiOperation({
    summary:
      "The signed-in wallet's profile, circles, created circles, group contract IDs and reputation",
  })
  @ApiOkResponse({ standardSchema: walletOverviewSchema })
  @ApiUnauthorizedResponse({ description: 'Not signed in', standardSchema: errorSchema })
  get(@CurrentUser() user: SessionUser) {
    return this.members.getWallet(user.walletAddress);
  }
}
