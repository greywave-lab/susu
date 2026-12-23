import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { IndexerService } from './indexer.service.js';
import { IndexerSettings } from './indexer.settings.js';
import { ReconcilerService } from './reconciler.service.js';

/**
 * Starts the polling and reconcile intervals when the app boots, if the
 * indexer is enabled and a factory is configured. The intervals live in
 * Nest's SchedulerRegistry, which clears them on shutdown.
 */
@Injectable()
export class IndexerScheduler implements OnApplicationBootstrap {
  private readonly logger = new Logger(IndexerScheduler.name);

  constructor(
    private readonly settings: IndexerSettings,
    private readonly indexer: IndexerService,
    private readonly reconciler: ReconcilerService,
    private readonly registry: SchedulerRegistry,
  ) {}

  onApplicationBootstrap() {
    if (!this.settings.enabled) {
      this.logger.log('Indexer disabled (INDEXER_ENABLED=false)');
      return;
    }
    if (!this.settings.factoryContractId) {
      this.logger.warn('Indexer idle: FACTORY_CONTRACT_ID is not set');
      return;
    }

    this.logger.log(
      `Indexing factory ${this.settings.factoryContractId} via ${this.settings.rpcUrl} ` +
        `every ${this.settings.pollIntervalMs} ms`,
    );
    this.every('indexer-poll', this.settings.pollIntervalMs, () => this.poll());
    this.every('indexer-reconcile', this.settings.reconcileIntervalMs, () => this.reconcile());
    void this.poll();
  }

  private every(name: string, ms: number, run: () => Promise<void>) {
    this.registry.addInterval(
      name,
      setInterval(() => void run(), ms),
    );
  }

  private async poll() {
    try {
      const processed = await this.indexer.tick();
      if (processed > 0) this.logger.log(`Indexed ${processed} new events`);
    } catch (error) {
      this.logger.error(`Polling failed: ${String(error)}`);
    }
  }

  private async reconcile() {
    try {
      const { checked, repaired, failed } = await this.reconciler.reconcileAll();
      this.logger.log(`Reconciled ${checked} circles: ${repaired} repaired, ${failed} failed`);
    } catch (error) {
      this.logger.error(`Reconcile failed: ${String(error)}`);
    }
  }
}
