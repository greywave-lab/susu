import { Controller, Get, type OnModuleDestroy, Query, Req, Res } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiProduces,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { RateLimit } from '../common/rate-limit/rate-limits.js';
import { contractAddressSchema } from '../common/validation/stellar.schemas.js';
import { errorSchema } from '../docs/api-schemas.js';
import { LiveEventBus } from './live-event-bus.js';
import { SseConnection } from './sse-connection.js';

/** Most circles one stream can follow. */
export const MAX_STREAM_CIRCLES = 20;

/** `?circle=C...` once or repeated, as a list (none means every circle). */
export const streamQuerySchema = z.object({
  circle: z
    .preprocess(
      (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]),
      z.array(contractAddressSchema).max(MAX_STREAM_CIRCLES),
    )
    .meta({
      description: `Only events of these circles (repeat the parameter, at most ${MAX_STREAM_CIRCLES}). Omit for every circle.`,
    }),
});

/** Live updates over server-sent events. */
@ApiTags('Live')
@Controller('events')
export class EventsController implements OnModuleDestroy {
  private readonly connections = new Set<SseConnection>();

  constructor(private readonly bus: LiveEventBus) {}

  @Get('stream')
  @RateLimit('stream')
  @ApiOperation({
    summary: 'Live updates (server-sent events)',
    description:
      'A text/event-stream that stays open. `chain_event` messages carry a ChainEvent as JSON ' +
      '(id `<ledger>-<txHash>-<eventIndex>`) as soon as the indexer stores it; `circle_updated` ' +
      'messages carry `{"address":"C..."}` when the check job repairs a circle. A `: ping` ' +
      'comment is sent every 25 s. Treat any message as a cue to refetch. Use EventSource; it ' +
      'reconnects by itself.',
  })
  @ApiProduces('text/event-stream')
  @ApiOkResponse({ description: 'The event stream' })
  @ApiBadRequestResponse({ description: 'Invalid circle address', standardSchema: errorSchema })
  @ApiTooManyRequestsResponse({ description: 'Too many new connections' })
  stream(
    @Query({ schema: streamQuerySchema }) query: z.infer<typeof streamQuerySchema>,
    @Req() request: Request,
    @Res() response: Response,
  ): void {
    response.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // Stops nginx-style proxies from buffering the stream.
      'X-Accel-Buffering': 'no',
    });
    response.flushHeaders();

    const connection = new SseConnection(response, this.bus, new Set(query.circle));
    this.connections.add(connection);
    connection.open();
    request.on('close', () => {
      connection.close();
      this.connections.delete(connection);
    });
  }

  /** Ends open streams on shutdown, so the HTTP server can close. */
  onModuleDestroy(): void {
    for (const connection of this.connections) connection.close();
    this.connections.clear();
  }
}
