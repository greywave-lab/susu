import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { ChainSource } from './chain-source.js';
import { EventProjector } from './event-projector.js';
import { IndexerScheduler } from './indexer.scheduler.js';
import { IndexerService } from './indexer.service.js';
import { IndexerSettings } from './indexer.settings.js';
import { ReconcilerService } from './reconciler.service.js';
import { SorobanChainSource } from './rpc/soroban-chain-source.js';

/**
 * Keeps the database in step with the contracts: polls factory and circle
 * events into the read model, and periodically re-checks circles against
 * the chain. Runs inside the API process; INDEXER_ENABLED turns it on.
 * Repositories come from the global persistence module.
 */
@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [
    IndexerSettings,
    { provide: ChainSource, useClass: SorobanChainSource },
    EventProjector,
    IndexerService,
    ReconcilerService,
    IndexerScheduler,
  ],
})
export class IndexerModule {}
