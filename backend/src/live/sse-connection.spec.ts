import { aChainEvent, contractAddress } from '../../test/support/builders.js';
import { InProcessLiveEventBus } from './live-event-bus.js';
import { formatSse, HEARTBEAT_INTERVAL_MS, SseConnection, type SseSink } from './sse-connection.js';

class FakeSink implements SseSink {
  chunks: string[] = [];
  ended = 0;
  write(chunk: string) {
    this.chunks.push(chunk);
  }
  end() {
    this.ended++;
  }
  get text() {
    return this.chunks.join('');
  }
}

describe('formatSse', () => {
  it('formats a chain event with its id, name and JSON data', () => {
    const event = aChainEvent({ ledger: 42, eventIndex: 3, circleAddress: contractAddress() });

    const text = formatSse({ type: 'chain_event', event });

    expect(text).toBe(
      `id: 42-${event.txHash}-3\nevent: chain_event\ndata: ${JSON.stringify(event)}\n\n`,
    );
    const data = JSON.parse(text.split('data: ')[1]) as { ledgerClosedAt: string };
    expect(data.ledgerClosedAt).toBe(event.ledgerClosedAt.toISOString());
  });

  it('formats a circle update with the circle address', () => {
    const address = contractAddress();
    expect(formatSse({ type: 'circle_updated', circleAddress: address })).toBe(
      `event: circle_updated\ndata: {"address":"${address}"}\n\n`,
    );
  });
});

describe('SseConnection', () => {
  let bus: InProcessLiveEventBus;
  let sink: FakeSink;

  beforeEach(() => {
    vi.useFakeTimers();
    bus = new InProcessLiveEventBus();
    sink = new FakeSink();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('starts with the reconnect delay and forwards every event without a filter', () => {
    const connection = new SseConnection(sink, bus);
    connection.open();
    const event = aChainEvent();

    bus.publish({ type: 'chain_event', event });

    expect(sink.chunks[0]).toMatch(/^retry: \d+\n/);
    expect(sink.text).toContain(formatSse({ type: 'chain_event', event }));
    connection.close();
  });

  it("forwards only the given circles' events", () => {
    const watched = contractAddress();
    const connection = new SseConnection(sink, bus, new Set([watched]));
    connection.open();
    const mine = aChainEvent({ circleAddress: watched });
    const other = aChainEvent({ circleAddress: contractAddress() });
    const factory = aChainEvent({ circleAddress: null });

    bus.publish({ type: 'chain_event', event: other });
    bus.publish({ type: 'chain_event', event: factory });
    bus.publish({ type: 'chain_event', event: mine });
    bus.publish({ type: 'circle_updated', circleAddress: watched });

    expect(sink.text).toContain(mine.txHash);
    expect(sink.text).not.toContain(other.txHash);
    expect(sink.text).not.toContain(factory.txHash);
    expect(sink.text).toContain(`"address":"${watched}"`);
    connection.close();
  });

  it('sends a heartbeat comment while idle', () => {
    const connection = new SseConnection(sink, bus);
    connection.open();

    vi.advanceTimersByTime(HEARTBEAT_INTERVAL_MS * 2);

    expect(sink.chunks.filter((c) => c === ': ping\n\n')).toHaveLength(2);
    connection.close();
  });

  it('stops listening, stops the heartbeat and ends the response once, on close', () => {
    const connection = new SseConnection(sink, bus);
    connection.open();

    connection.close();
    connection.close();
    const before = sink.chunks.length;
    bus.publish({ type: 'circle_updated', circleAddress: contractAddress() });
    vi.advanceTimersByTime(HEARTBEAT_INTERVAL_MS);

    expect(sink.chunks).toHaveLength(before);
    expect(sink.ended).toBe(1);
    expect(bus.size).toBe(0);
  });
});
