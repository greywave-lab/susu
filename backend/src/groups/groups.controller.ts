import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { z } from 'zod';
import { RateLimit } from '../common/rate-limit/rate-limits.js';
import { type Pagination, paginationSchema } from '../common/validation/pagination.schema.js';
import { contractAddressSchema } from '../common/validation/stellar.schemas.js';
import {
  chainEventSchema,
  circleSchema,
  cycleSchema,
  errorSchema,
  groupDetailSchema,
  inviteSchema,
  memberSchema,
} from '../docs/api-schemas.js';
import { GroupsService } from './groups.service.js';

const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Circles, addressed by their group contract address. */
@ApiTags('Groups')
@ApiBadRequestResponse({ description: 'Invalid address or query', standardSchema: errorSchema })
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  @RateLimit('reads')
  @ApiOperation({ summary: 'List circles, newest first' })
  @ApiOkResponse({ standardSchema: z.array(circleSchema) })
  list(@Query({ schema: paginationSchema }) query: Pagination) {
    return this.groups.listGroups(query);
  }

  @Get(':address')
  @ApiOperation({ summary: 'Get a circle with its members (rotation order) and cycles' })
  @ApiOkResponse({ standardSchema: groupDetailSchema })
  @ApiNotFoundResponse({ description: 'No circle at that address', standardSchema: errorSchema })
  get(@Param('address', { schema: contractAddressSchema }) address: string) {
    return this.groups.getGroup(address);
  }

  @Get(':address/members')
  @RateLimit('reads')
  @ApiOperation({ summary: "The circle's members, in rotation order" })
  @ApiOkResponse({ standardSchema: z.array(memberSchema) })
  @ApiNotFoundResponse({ description: 'No circle at that address', standardSchema: errorSchema })
  members(@Param('address', { schema: contractAddressSchema }) address: string) {
    return this.groups.getMembers(address);
  }

  @Get(':address/cycles')
  @RateLimit('reads')
  @ApiOperation({ summary: "The circle's cycles so far, oldest first" })
  @ApiOkResponse({ standardSchema: z.array(cycleSchema) })
  @ApiNotFoundResponse({ description: 'No circle at that address', standardSchema: errorSchema })
  cycles(@Param('address', { schema: contractAddressSchema }) address: string) {
    return this.groups.getCycles(address);
  }

  @Get(':address/activity')
  @RateLimit('reads')
  @ApiOperation({ summary: "The circle's contract events, newest first" })
  @ApiOkResponse({ standardSchema: z.array(chainEventSchema) })
  @ApiNotFoundResponse({ description: 'No circle at that address', standardSchema: errorSchema })
  activity(
    @Param('address', { schema: contractAddressSchema }) address: string,
    @Query({ schema: activityQuerySchema }) query: z.infer<typeof activityQuerySchema>,
  ) {
    return this.groups.getActivity(address, query.limit);
  }

  @Get(':address/invites')
  @RateLimit('reads')
  @ApiOperation({
    summary: 'Wallets invited to an invite-only circle',
    description:
      'Mirrors the contract invite list (member_invited / invite_revoked). Empty for open circles.',
  })
  @ApiOkResponse({ standardSchema: z.array(inviteSchema) })
  @ApiNotFoundResponse({ description: 'No circle at that address', standardSchema: errorSchema })
  invites(@Param('address', { schema: contractAddressSchema }) address: string) {
    return this.groups.getInvites(address);
  }
}
