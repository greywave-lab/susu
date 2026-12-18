import { Controller, Get, Param, Query } from '@nestjs/common';
import { z } from 'zod';
import { type Pagination, paginationSchema } from '../common/validation/pagination.schema.js';
import { contractAddressSchema } from '../common/validation/stellar.schemas.js';
import { GroupsService } from './groups.service.js';

const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Circles, addressed by their group contract address. */
@Controller('groups')
export class GroupsController {
  constructor(private readonly groups: GroupsService) {}

  @Get()
  list(@Query({ schema: paginationSchema }) query: Pagination) {
    return this.groups.listGroups(query);
  }

  @Get(':address')
  get(@Param('address', { schema: contractAddressSchema }) address: string) {
    return this.groups.getGroup(address);
  }

  @Get(':address/activity')
  activity(
    @Param('address', { schema: contractAddressSchema }) address: string,
    @Query({ schema: activityQuerySchema }) query: z.infer<typeof activityQuerySchema>,
  ) {
    return this.groups.getActivity(address, query.limit);
  }
}
