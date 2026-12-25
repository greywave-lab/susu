import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { RateLimit } from '../common/rate-limit/rate-limits.js';
import { accountAddressSchema } from '../common/validation/stellar.schemas.js';
import { chainEventSchema, errorSchema, walletOverviewSchema } from '../docs/api-schemas.js';
import { MembersService } from './members.service.js';

const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .meta({ description: 'Only events from ledgers before this one, to page back' }),
});

/** A wallet's circles and profile, addressed by its Stellar account address. */
@ApiTags('Members')
@ApiBadRequestResponse({ description: 'Not an account address', standardSchema: errorSchema })
@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get(':address')
  @ApiOperation({
    summary: "A wallet's profile, circles, created circles, group contract IDs and reputation",
  })
  @ApiOkResponse({ standardSchema: walletOverviewSchema })
  get(@Param('address', { schema: accountAddressSchema }) address: string) {
    return this.members.getWallet(address);
  }

  @Get(':address/activity')
  @RateLimit('reads')
  @ApiOperation({
    summary: 'Contract events of every circle the wallet belongs to or created, newest first',
  })
  @ApiOkResponse({ standardSchema: z.array(chainEventSchema) })
  activity(
    @Param('address', { schema: accountAddressSchema }) address: string,
    @Query({ schema: activityQuerySchema }) query: z.infer<typeof activityQuerySchema>,
  ) {
    return this.members.getActivity(address, query);
  }
}
