import { Module } from '@nestjs/common';
import { ApiModule } from './api.module.js';
import { AppConfigModule } from './config/config.module.js';
import { IndexerModule } from './indexer/indexer.module.js';
import { PersistenceModule } from './persistence/persistence.module.js';

@Module({
  imports: [AppConfigModule.forRoot(), PersistenceModule, ApiModule, IndexerModule],
})
export class AppModule {}
