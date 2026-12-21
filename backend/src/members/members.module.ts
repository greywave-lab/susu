import { Module } from '@nestjs/common';
import { MeController } from './me.controller.js';
import { MembersController } from './members.controller.js';
import { MembersService } from './members.service.js';

/** Wallet read endpoints, public and signed-in. Repositories come from the global persistence module. */
@Module({
  controllers: [MembersController, MeController],
  providers: [MembersService],
})
export class MembersModule {}
