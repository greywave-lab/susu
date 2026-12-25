import type { INestApplication } from '@nestjs/common';
import { get, type IncomingMessage } from 'node:http';
import type { AddressInfo, Server } from 'node:net';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { LiveEventBus } from '../src/live/live-event-bus.js';
import { aChainEvent, contractAddress } from './support/builders.js';
import { createTestApp, type TestApp } from './support/test-app.js';

/** An open SSE connection: everything received so far, and a way to wait for more. */
interface Stream {
  response: IncomingMessage;
  text: () => string;
  waitFor: (needle: string) => Promise<void>;
  close: () => void;
}

// The live update stream over a real socket (supertest buffers whole
// responses, which never end here).
describe('Live events (e2e)', () => {
  let testApp: TestApp;
  let app: INestApplication<App>;
  let bus: LiveEventBus;
  let baseUrl: string;
  const streams: Stream[] = [];

  async function start(env: Record<string, string> = {}) {
    testApp = await createTestApp({}, undefined, env);
    ({ app } = testApp);
    bus = app.get(LiveEventBus);
    await app.listen(0, '127.0.0.1');
    const { port } = (app.getHttpServer() as unknown as Server).address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}`;
  }

  function open(path: string): Promise<Stream> {
    return new Promise((resolve, reject) => {
      const req = get(`${baseUrl}${path}`, (response) => {
        let received = '';
        const waiters: { needle: string; done: () => void }[] = [];
        response.setEncoding('utf8');
        response.on('data', (chunk: string) => {
          received += chunk;
          for (const w of waiters.filter((w) => received.includes(w.needle))) w.done();
        });
        const stream: Stream = {
          response,
          text: () => received,
          waitFor: (needle) =>
            received.includes(needle)
              ? Promise.resolve()
              : new Promise((done) => waiters.push({ needle, done })),
          close: () => req.destroy(),
        };
        streams.push(stream);
        resolve(stream);
      });
      req.on('error', reject);
    });
  }

  afterEach(async () => {
    for (const stream of streams.splice(0)) stream.close();
    await testApp.close();
  });

  it('streams chain events as server-sent events', async () => {
    await start();
    const stream = await open('/v1/events/stream');
    await stream.waitFor(': connected');
    const event = aChainEvent({ circleAddress: contractAddress(), ledger: 77, eventIndex: 2 });

    bus.publish({ type: 'chain_event', event });
    await stream.waitFor(event.txHash);

    expect(stream.response.statusCode).toBe(200);
    expect(stream.response.headers['content-type']).toMatch(/^text\/event-stream/);
    expect(stream.response.headers['cache-control']).toContain('no-cache');
    expect(stream.response.headers['x-accel-buffering']).toBe('no');
    expect(stream.text()).toContain(`id: 77-${event.txHash}-2\nevent: chain_event\ndata: {`);
  });

  it('filters by the circle parameters', async () => {
    await start();
    const [a, b, c] = [contractAddress(), contractAddress(), contractAddress()];
    const stream = await open(`/v1/events/stream?circle=${a}&circle=${b}`);
    await stream.waitFor(': connected');

    bus.publish({ type: 'circle_updated', circleAddress: c });
    bus.publish({ type: 'circle_updated', circleAddress: b });
    await stream.waitFor(b);

    expect(stream.text()).toContain(`event: circle_updated\ndata: {"address":"${b}"}`);
    expect(stream.text()).not.toContain(c);
  });

  it('accepts a single circle parameter', async () => {
    await start();
    const a = contractAddress();
    const stream = await open(`/v1/events/stream?circle=${a}`);
    await stream.waitFor(': connected');

    bus.publish({ type: 'circle_updated', circleAddress: a });

    await stream.waitFor(a);
  });

  it('stops listening when the client disconnects', async () => {
    await start();
    const stream = await open('/v1/events/stream');
    await stream.waitFor(': connected');
    const listening = (bus as unknown as { size: number }).size;

    stream.close();
    await vi.waitFor(() => expect((bus as unknown as { size: number }).size).toBe(listening - 1));
  });

  it('rejects bad circle addresses and more than 20 circles with 400', async () => {
    await start();
    const server = app.getHttpServer();
    const bad = await request(server).get('/v1/events/stream?circle=nope').expect(400);
    expect(bad.body.errors[0].path).toMatch(/^circle/);
    const many = Array.from({ length: 21 }, () => `circle=${contractAddress()}`).join('&');
    await request(server).get(`/v1/events/stream?${many}`).expect(400);
  });

  it('limits new connections with the stream limit', async () => {
    await start({ RATE_LIMIT_STREAM_PER_MINUTE: '1' });
    const first = await open('/v1/events/stream');
    await first.waitFor(': connected');

    const second = await open('/v1/events/stream');

    expect(second.response.statusCode).toBe(429);
  });
});
