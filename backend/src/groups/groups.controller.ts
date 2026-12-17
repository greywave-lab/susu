import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { GroupsService } from './groups.service.js';

@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  @Get()
  list() {
    return this.groupsService.listGroups();
  }

  @Get(':id')
  get(@Param('id', ParseIntPipe) id: number) {
    return this.groupsService.getGroup(id);
  }

  @Get(':id/activity')
  activity(@Param('id', ParseIntPipe) id: number) {
    return this.groupsService.getActivity(id);
  }
}
