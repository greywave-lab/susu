import { Module } from '@nestjs/common';
import { IndexerService } from './indexer.service.js';

@Module({
  providers: [IndexerService],
})
export class IndexerModule {}
