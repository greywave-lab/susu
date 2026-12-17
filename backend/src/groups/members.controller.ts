import { Controller, Get, Param } from '@nestjs/common';
import { GroupsService } from './groups.service.js';

@Controller('members')
export class MembersController {
  constructor(private readonly groupsService: GroupsService) {}

  @Get(':address')
  get(@Param('address') address: string) {
    return this.groupsService.getMemberships(address);
  }
}
