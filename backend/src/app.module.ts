import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module.js';
import { GroupsModule } from './groups/groups.module.js';
import { MembersModule } from './members/members.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';

@Module({
  imports: [AppConfigModule.forRoot(), PersistenceModule, GroupsModule, MembersModule],
})
export class AppModule {}
