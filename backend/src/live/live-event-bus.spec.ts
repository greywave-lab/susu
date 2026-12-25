import { aChainEvent, contractAddress } from '../../test/support/builders.js';
import { circleOf, InProcessLiveEventBus, type LiveEvent } from './live-event-bus.js';

describe('InProcessLiveEventBus', () => {
  const updated: LiveEvent = { type: 'circle_updated', circleAddress: contractAddress() };

  it('delivers published events to every listener', () => {
    const bus = new InProcessLiveEventBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.subscribe(a);
    bus.subscribe(b);

    bus.publish(updated);

    expect(a).toHaveBeenCalledWith(updated);
    expect(b).toHaveBeenCalledWith(updated);
  });

  it('stops delivering once a listener unsubscribes', () => {
    const bus = new InProcessLiveEventBus();
    const listener = vi.fn();
    const unsubscribe = bus.subscribe(listener);

    unsubscribe();
    bus.publish(updated);

    expect(listener).not.toHaveBeenCalled();
    expect(bus.size).toBe(0);
  });

  it('keeps delivering to the others when one listener throws', () => {
    const bus = new InProcessLiveEventBus();
    const healthy = vi.fn();
    bus.subscribe(() => {
      throw new Error('socket gone');
    });
    bus.subscribe(healthy);

    expect(() => bus.publish(updated)).not.toThrow();
    expect(healthy).toHaveBeenCalledWith(updated);
  });
});

describe('circleOf', () => {
  it('reads the circle of a chain event or a circle update', () => {
    const circle = contractAddress();
    expect(circleOf({ type: 'circle_updated', circleAddress: circle })).toBe(circle);
    expect(circleOf({ type: 'chain_event', event: aChainEvent({ circleAddress: circle }) })).toBe(
      circle,
    );
    expect(circleOf({ type: 'chain_event', event: aChainEvent({ circleAddress: null }) })).toBe(
      null,
    );
  });
});
