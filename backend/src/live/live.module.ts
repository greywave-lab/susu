import { Global, Module } from '@nestjs/common';
import { EventsController } from './events.controller.js';
import { InProcessLiveEventBus, LiveEventBus } from './live-event-bus.js';

/**
 * Live updates: the event bus the indexer publishes to, and the SSE stream
 * clients subscribe to. Global, so the indexer can publish without
 * importing it.
 */
@Global()
@Module({
  controllers: [EventsController],
  providers: [{ provide: LiveEventBus, useClass: InProcessLiveEventBus }],
  exports: [LiveEventBus],
})
export class LiveModule {}
