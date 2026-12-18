import { Module } from '@nestjs/common';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';

/** Wallet read endpoints. Repositories come from the global persistence module. */
@Module({
  controllers: [MembersController],
  providers: [MembersService],
})
export class MembersModule {}
