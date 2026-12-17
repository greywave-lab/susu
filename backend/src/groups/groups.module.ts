import { Module } from '@nestjs/common';
import { GroupsController } from './groups.controller.js';
import { MembersController } from './members.controller.js';
import { GroupsService } from './groups.service.js';

@Module({
  controllers: [GroupsController, MembersController],
  providers: [GroupsService],
})
export class GroupsModule {}
