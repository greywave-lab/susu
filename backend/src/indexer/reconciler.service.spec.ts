import { accountAddress, aCircle, aCycle, aMember } from '../../test/support/builders.js';
import { FakeChainSource } from '../../test/support/fake-chain-source.js';
import { inMemoryRepositories } from '../../test/support/in-memory.repositories.js';
import type { GroupSnapshot } from './chain-source.js';
import { InProcessLiveEventBus, type LiveEvent } from '../live/live-event-bus.js';
import { ReconcilerService } from './reconciler.service.js';

const STARTED = 1767225600;
const WEEK = 604_800;

describe('ReconcilerService', () => {
  let chain: FakeChainSource;
  let repos: ReturnType<typeof inMemoryRepositories>;
  let reconciler: ReconcilerService;
  let published: LiveEvent[];

  beforeEach(() => {
    chain = new FakeChainSource();
    repos = inMemoryRepositories();
    const live = new InProcessLiveEventBus();
    published = [];
    live.subscribe((event) => published.push(event));
    reconciler = new ReconcilerService(
      chain,
      repos.circles,
      repos.members,
      repos.cycles,
      repos.invites,
      repos.transactor,
      live,
    );
  });

  /** A circle stored as "forming" while the chain has it active in cycle 1. */
  async function driftedCircle() {
    const initiator = accountAddress();
    const other = accountAddress();
    const stale = accountAddress();
    const circle = aCircle({ initiatorAddress: initiator, status: 'forming', memberCount: 2 });
    await repos.circles.upsert(circle);
    await repos.members.upsert(
      aMember({ circleAddress: circle.address, walletAddress: initiator, position: 0 }),
    );
    // Left on chain, but the member_left event was missed.
    await repos.members.upsert(
      aMember({ circleAddress: circle.address, walletAddress: stale, position: 1 }),
    );

    const snapshot: GroupSnapshot = {
      initiator,
      config: {
        token: circle.tokenAddress,
        contributionAmount: circle.contributionAmount,
        cycleDuration: circle.cycleDuration,
        maxMembers: circle.maxMembers,
        firstDue: null,
        inviteOnly: false,
      },
      state: { status: 'active', currentCycle: 1, memberCount: 2, startedAt: STARTED },
      members: [
        {
          walletAddress: initiator,
          position: 0,
          stake: circle.contributionAmount,
          paidOut: false,
          missedCount: 0,
        },
        {
          walletAddress: other,
          position: 1,
          stake: circle.contributionAmount,
          paidOut: false,
          missedCount: 0,
        },
      ],
      currentCycle: {
        number: 1,
        recipient: initiator,
        deadline: STARTED + WEEK,
        contributions: 1,
        settled: false,
        payout: '0',
      },
    };
    chain.snapshots.set(circle.address, snapshot);
    return { circle, initiator, other, stale };
  }

  it('repairs a circle, its members and its current cycle from the chain', async () => {
    const { circle, initiator, other, stale } = await driftedCircle();

    const report = await reconciler.reconcileAll();

    expect(report).toEqual({ checked: 1, repaired: 1, failed: 0 });
    expect(await repos.circles.findByAddress(circle.address)).toMatchObject({
      status: 'active',
      currentCycle: 1,
      startedAt: new Date(STARTED * 1000),
    });
    const members = await repos.members.listByCircle(circle.address);
    expect(members.map((m) => m.walletAddress)).toEqual([initiator, other]);
    expect(members.some((m) => m.walletAddress === stale)).toBe(false);
    expect(await repos.cycles.find(circle.address, 1)).toMatchObject({
      recipientAddress: initiator,
      contributions: 1,
      deadline: new Date((STARTED + WEEK) * 1000),
    });
  });

  it('changes nothing when the database already matches', async () => {
    await driftedCircle();
    await reconciler.reconcileAll();

    expect(await reconciler.reconcileAll()).toEqual({ checked: 1, repaired: 0, failed: 0 });
  });

  it('announces each repaired circle on the live bus, and only those', async () => {
    const { circle } = await driftedCircle();

    await reconciler.reconcileAll();
    await reconciler.reconcileAll();

    expect(published).toEqual([{ type: 'circle_updated', circleAddress: circle.address }]);
  });

  it('revokes invites the contract no longer has', async () => {
    const { circle } = await driftedCircle();
    const kept = accountAddress();
    const dropped = accountAddress();
    await repos.invites.invite(circle.address, kept, new Date('2026-12-20T00:00:00Z'));
    await repos.invites.invite(circle.address, dropped, new Date('2026-12-21T00:00:00Z'));
    chain.invited.add(`${circle.address}:${kept}`);

    await reconciler.reconcileAll();

    const active = await repos.invites.listActive(circle.address);
    expect(active.map((i) => i.walletAddress)).toEqual([kept]);
  });

  it('skips completed circles', async () => {
    await repos.circles.upsert(aCircle({ status: 'completed' }));

    expect(await reconciler.reconcileAll()).toEqual({ checked: 0, repaired: 0, failed: 0 });
  });

  it('keeps going when one circle cannot be read', async () => {
    await repos.circles.upsert(aCircle()); // no snapshot: the read fails
    await driftedCircle();

    expect(await reconciler.reconcileAll()).toMatchObject({ checked: 2, failed: 1, repaired: 1 });
  });

  it('updates a stored cycle that drifted', async () => {
    const { circle, initiator } = await driftedCircle();
    await repos.cycles.upsert(
      aCycle({
        circleAddress: circle.address,
        number: 1,
        recipientAddress: initiator,
        contributions: 0,
      }),
    );

    await reconciler.reconcileAll();

    expect((await repos.cycles.find(circle.address, 1))?.contributions).toBe(1);
  });
});
