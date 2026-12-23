import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../config/env.schema.js';

/** Indexer configuration, read once from the validated environment. */
@Injectable()
export class IndexerSettings {
  readonly enabled: boolean;
  readonly rpcUrl: string;
  readonly networkPassphrase: string;
  /** The factory contract to follow. The indexer idles without it. */
  readonly factoryContractId: string | undefined;
  /** Where to start on a fresh database. Defaults to a recent window. */
  readonly startLedger: number | undefined;
  readonly pollIntervalMs: number;
  /** Events per RPC page. */
  readonly batchSize: number;
  readonly reconcileIntervalMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.enabled = config.get('INDEXER_ENABLED', { infer: true });
    this.rpcUrl = config.get('STELLAR_RPC_URL', { infer: true });
    this.networkPassphrase = config.get('STELLAR_NETWORK_PASSPHRASE', { infer: true });
    this.factoryContractId = config.get('FACTORY_CONTRACT_ID', { infer: true });
    this.startLedger = config.get('INDEXER_START_LEDGER', { infer: true });
    this.pollIntervalMs = config.get('INDEXER_POLL_INTERVAL_MS', { infer: true });
    this.batchSize = config.get('INDEXER_BATCH_SIZE', { infer: true });
    this.reconcileIntervalMs = config.get('RECONCILE_INTERVAL_MS', { infer: true });
  }
}
