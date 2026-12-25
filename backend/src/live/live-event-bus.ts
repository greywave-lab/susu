import { Injectable, Logger } from '@nestjs/common';
import type { ChainEvent } from '../domain/chain-event.js';

/**
 * Something clients should know about as it happens, so they can refetch:
 * a contract event the indexer just stored, or a circle the reconciler just
 * repaired.
 */
export type LiveEvent =
  { type: 'chain_event'; event: ChainEvent } | { type: 'circle_updated'; circleAddress: string };

export type LiveEventListener = (event: LiveEvent) => void;

/** The circle a live event is about, if any (factory events may have none). */
export function circleOf(event: LiveEvent): string | null {
  return event.type === 'chain_event' ? event.event.circleAddress : event.circleAddress;
}

/**
 * Fans live events out to whoever is listening (the SSE streams). Publish
 * only after the change is committed, so a client that refetches sees it.
 */
export abstract class LiveEventBus {
  abstract publish(event: LiveEvent): void;

  /** Starts listening. Returns a function that stops. */
  abstract subscribe(listener: LiveEventListener): () => void;
}

/**
 * The bus for a single app instance (Render runs one). With several
 * instances, swap in one backed by Postgres LISTEN/NOTIFY or Redis.
 */
@Injectable()
export class InProcessLiveEventBus extends LiveEventBus {
  private readonly logger = new Logger(InProcessLiveEventBus.name);
  private readonly listeners = new Set<LiveEventListener>();

  publish(event: LiveEvent): void {
    for (const listener of this.listeners) {
      // One broken stream must not stop the others, or the indexer.
      try {
        listener(event);
      } catch (error) {
        this.logger.warn(`Live event listener failed: ${String(error)}`);
      }
    }
  }

  subscribe(listener: LiveEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /** How many listeners are attached. */
  get size(): number {
    return this.listeners.size;
  }
}
