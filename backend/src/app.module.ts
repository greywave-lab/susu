import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { SupabaseModule } from './supabase/supabase.module.js';
import { IndexerModule } from './indexer/indexer.module.js';
import { GroupsModule } from './groups/groups.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    SupabaseModule,
    IndexerModule,
    GroupsModule,
  ],
})
export class AppModule {}
