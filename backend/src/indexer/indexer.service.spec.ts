import { accountAddress, contractAddress } from '../../test/support/builders.js';
import { FakeChainSource, testIndexerSettings } from '../../test/support/fake-chain-source.js';
import { inMemoryRepositories } from '../../test/support/in-memory.repositories.js';
import type { LiveEvent } from '../live/live-event-bus.js';
import { InProcessLiveEventBus } from '../live/live-event-bus.js';
import { EventProjector } from './event-projector.js';
import { FACTORY_STREAM, GROUPS_STREAM, IndexerService } from './indexer.service.js';

const AMOUNT = '1000000000';
const WEEK = 604_800;

describe('IndexerService', () => {
  const factory = contractAddress();
  let chain: FakeChainSource;
  let repos: ReturnType<typeof inMemoryRepositories>;
  let indexer: IndexerService;
  let projector: EventProjector;
  let live: InProcessLiveEventBus;
  let published: LiveEvent[];

  function build(overrides: Parameters<typeof testIndexerSettings>[0] = {}) {
    projector = new EventProjector(
      repos.circles,
      repos.members,
      repos.cycles,
      repos.contributions,
      repos.invites,
    );
    indexer = new IndexerService(
      chain,
      repos.circles,
      repos.cursors,
      repos.events,
      repos.transactor,
      projector,
      testIndexerSettings({ factoryContractId: factory, ...overrides }),
      live,
    );
  }

  beforeEach(() => {
    chain = new FakeChainSource();
    repos = inMemoryRepositories();
    live = new InProcessLiveEventBus();
    published = [];
    live.subscribe((event) => published.push(event));
    build();
  });

  /** What the factory and the group constructor emit in one create_group call. */
  function createCircle(
    opts: { firstDue?: number | null; inviteOnly?: boolean; ledger?: number } = {},
  ) {
    const group = contractAddress();
    const initiator = accountAddress();
    const ledger = opts.ledger ?? chain.latest;
    chain.emit(
      factory,
      'group_created',
      [initiator, group],
      {
        config: {
          token: contractAddress(),
          contribution_amount: AMOUNT,
          cycle_duration: String(WEEK),
          max_members: 3,
          first_due: opts.firstDue === undefined ? null : String(opts.firstDue),
          invite_only: opts.inviteOnly ?? false,
        },
      },
      ledger,
    );
    chain.emit(group, 'member_joined', [initiator], { position: 0, stake: AMOUNT }, ledger);
    return { group, initiator };
  }

  const memberJoined = (group: string, member: string, position: number) =>
    chain.emit(group, 'member_joined', [member], { position, stake: AMOUNT });

  /** Fills a 3-member circle: two more joins, then group_started and cycle 1. */
  function fillAndStart(group: string, initiator: string) {
    const [a, b] = [accountAddress(), accountAddress()];
    memberJoined(group, a, 1);
    memberJoined(group, b, 2);
    chain.emit(group, 'group_started', [], { member_count: 3, started_at: '1767225600' });
    chain.emit(group, 'cycle_started', ['1'], {
      recipient: initiator,
      deadline: String(1767225600 + WEEK),
    });
    return [a, b];
  }

  describe('factory stream', () => {
    it('registers circles from group_created with the config in the event', async () => {
      const { group, initiator } = createCircle({ firstDue: 1767225600, inviteOnly: true });

      await indexer.tick();

      expect(await repos.circles.findByAddress(group)).toMatchObject({
        address: group,
        factoryAddress: factory,
        initiatorAddress: initiator,
        contributionAmount: AMOUNT,
        cycleDuration: WEEK,
        maxMembers: 3,
        status: 'forming',
        memberCount: 1,
        firstDue: new Date(1767225600 * 1000),
        inviteOnly: true,
      });
      // The constructor's member_joined, in the same ledger, is applied too.
      expect(await repos.members.listByCircle(group)).toHaveLength(1);
    });

    it('resumes from the saved paging cursor', async () => {
      createCircle();
      await indexer.tick();
      const saved = await repos.cursors.get(FACTORY_STREAM);
      expect(saved?.cursor).toBeTruthy();

      chain.queries.length = 0;
      await indexer.tick();

      expect(chain.queries[0]).toMatchObject({ contractIds: [factory], cursor: saved?.cursor });
    });

    it('pages through more events than one batch', async () => {
      build({ batchSize: 2 });
      for (let i = 0; i < 5; i++) createCircle();

      await indexer.tick();

      expect(await repos.circles.listAddresses()).toHaveLength(5);
      const factoryQueries = chain.queries.filter((q) => q.contractIds[0] === factory);
      expect(factoryQueries.length).toBeGreaterThanOrEqual(3);
    });

    it('restarts from the last ledger when a cursor is rejected', async () => {
      createCircle();
      await indexer.tick();
      chain.rejectCursors = true;
      const { group } = createCircle({ ledger: chain.latest + 10 });

      await indexer.tick();

      expect(await repos.circles.findByAddress(group)).not.toBeNull();
    });
  });

  describe('group streams', () => {
    it('queries at most 25 contracts per request', async () => {
      for (let i = 0; i < 30; i++) createCircle();

      await indexer.tick();

      const groupQueries = chain.queries.filter((q) => !q.contractIds.includes(factory));
      expect(groupQueries.map((q) => q.contractIds.length).sort((a, b) => b - a)).toEqual([25, 5]);
    });

    it('records each event exactly once, even when the same pages are read again', async () => {
      const { group, initiator } = createCircle();
      fillAndStart(group, initiator);
      await indexer.tick();
      const before = {
        events: repos.events.rows.length,
        members: await repos.members.listByCircle(group),
        circle: await repos.circles.findByAddress(group),
      };

      // Forget the progress, so every page is read again.
      await repos.cursors.save({ stream: FACTORY_STREAM, cursor: null, lastLedger: 0 });
      await repos.cursors.save({ stream: GROUPS_STREAM, cursor: null, lastLedger: 0 });
      expect(await indexer.tick()).toBe(0);

      expect(repos.events.rows).toHaveLength(before.events);
      expect(await repos.members.listByCircle(group)).toEqual(before.members);
      expect(await repos.circles.findByAddress(group)).toEqual(before.circle);
    });

    it('publishes each newly stored event once, on the live bus', async () => {
      const { group, initiator } = createCircle();
      fillAndStart(group, initiator);
      await indexer.tick();

      expect(published).toHaveLength(repos.events.rows.length);
      expect(published.every((e) => e.type === 'chain_event')).toBe(true);
      expect(published.map((e) => e.type === 'chain_event' && e.event)).toEqual(repos.events.rows);

      await repos.cursors.save({ stream: FACTORY_STREAM, cursor: null, lastLedger: 0 });
      await repos.cursors.save({ stream: GROUPS_STREAM, cursor: null, lastLedger: 0 });
      const count = published.length;
      await indexer.tick();
      expect(published).toHaveLength(count);
    });

    it('does not publish an event whose effects failed to apply', async () => {
      createCircle();
      vi.spyOn(projector, 'apply').mockRejectedValue(new Error('database down'));

      await expect(indexer.tick()).rejects.toThrow('database down');

      expect(published).toEqual([]);
    });

    it('saves the ledger the factory reached as the groups watermark', async () => {
      createCircle({ ledger: 1_000 });
      await indexer.tick();

      expect((await repos.cursors.get(GROUPS_STREAM))?.lastLedger).toBe(1_000);
    });

    it('picks up later events of known circles', async () => {
      const { group } = createCircle({ ledger: 1_000 });
      await indexer.tick();

      chain.emit(group, 'member_joined', [accountAddress()], { position: 1, stake: AMOUNT }, 1_005);
      await indexer.tick();

      expect(await repos.members.listByCircle(group)).toHaveLength(2);
      expect((await repos.cursors.get(GROUPS_STREAM))?.lastLedger).toBe(1_005);
    });
  });

  describe('projection', () => {
    it('member_joined and member_left keep positions and counts in step', async () => {
      const { group, initiator } = createCircle();
      const [a, b] = [accountAddress(), accountAddress()];
      memberJoined(group, a, 1);
      memberJoined(group, b, 2);
      chain.emit(group, 'member_left', [a], { refund: AMOUNT });
      await indexer.tick();

      const members = await repos.members.listByCircle(group);
      expect(members.map((m) => [m.walletAddress, m.position])).toEqual([
        [initiator, 0],
        [b, 1],
      ]);
      expect((await repos.circles.findByAddress(group))?.memberCount).toBe(2);
    });

    it('group_started and cycle_started activate the circle and open cycle 1', async () => {
      const { group, initiator } = createCircle();
      fillAndStart(group, initiator);
      await indexer.tick();

      expect(await repos.circles.findByAddress(group)).toMatchObject({
        status: 'active',
        currentCycle: 1,
        memberCount: 3,
        startedAt: new Date(1767225600 * 1000),
      });
      expect(await repos.cycles.find(group, 1)).toMatchObject({
        recipientAddress: initiator,
        deadline: new Date((1767225600 + WEEK) * 1000),
        contributions: 0,
        settled: false,
      });
    });

    it('contribution_made records the payment and counts it on the cycle', async () => {
      const { group, initiator } = createCircle();
      const [a] = fillAndStart(group, initiator);
      chain.emit(group, 'contribution_made', [a], { cycle: 1, amount: AMOUNT });
      await indexer.tick();

      expect(await repos.contributions.listByCycle(group, 1)).toEqual([
        expect.objectContaining({ walletAddress: a, amount: AMOUNT }),
      ]);
      expect((await repos.cycles.find(group, 1))?.contributions).toBe(1);
    });

    it('stake_slashed and payout_released settle the cycle', async () => {
      const { group, initiator } = createCircle();
      const [a, b] = fillAndStart(group, initiator);
      chain.emit(group, 'contribution_made', [a], { cycle: 1, amount: AMOUNT });
      chain.emit(group, 'contribution_made', [initiator], { cycle: 1, amount: AMOUNT });
      chain.emit(group, 'stake_slashed', [b], { cycle: 1, amount: '400000000' });
      chain.emit(group, 'payout_released', [initiator], { cycle: 1, amount: '2400000000' });
      await indexer.tick();

      const members = await repos.members.listByCircle(group);
      expect(members.find((m) => m.walletAddress === b)).toMatchObject({
        stake: '600000000',
        missedCount: 1,
      });
      expect(members.find((m) => m.walletAddress === initiator)?.paidOut).toBe(true);
      expect(await repos.cycles.find(group, 1)).toMatchObject({
        settled: true,
        payout: '2400000000',
      });
    });

    it('group_completed marks the circle done and stakes refunded', async () => {
      const { group, initiator } = createCircle();
      fillAndStart(group, initiator);
      chain.emit(group, 'group_completed', [], { completed_at: '1769040000' });
      await indexer.tick();

      expect(await repos.circles.findByAddress(group)).toMatchObject({
        status: 'completed',
        completedAt: new Date(1769040000 * 1000),
      });
      const stakes = (await repos.members.listByCircle(group)).map((m) => m.stake);
      expect(stakes).toEqual(['0', '0', '0']);
    });

    it('member_invited and invite_revoked maintain the invite list', async () => {
      const { group } = createCircle({ inviteOnly: true });
      const [a, b] = [accountAddress(), accountAddress()];
      chain.emit(group, 'member_invited', [a], {});
      chain.emit(group, 'member_invited', [b], {});
      chain.emit(group, 'invite_revoked', [a], {});
      await indexer.tick();

      const active = await repos.invites.listActive(group);
      expect(active.map((i) => i.walletAddress)).toEqual([b]);
    });

    it('logs every event, including ones it does not project', async () => {
      chain.emit(factory, 'pause_changed', [], { paused: true });
      await indexer.tick();

      expect(repos.events.rows.map((e) => e.name)).toEqual(['pause_changed']);
    });
  });

  it('does nothing without a factory contract', async () => {
    build({ factoryContractId: undefined });
    createCircle();

    expect(await indexer.tick()).toBe(0);
    expect(chain.queries).toEqual([]);
  });
});
