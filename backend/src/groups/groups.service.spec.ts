import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { inMemoryRepositories } from '../../test/support/in-memory.repositories.js';
import { aChainEvent, aCircle, aCycle, aMember } from '../../test/support/builders.js';
import { GroupsService } from './groups.service.js';

describe('GroupsService', () => {
  let service: GroupsService;
  let repos: ReturnType<typeof inMemoryRepositories>;

  beforeEach(async () => {
    repos = inMemoryRepositories();
    const moduleRef = await Test.createTestingModule({
      providers: [GroupsService, ...repos.providers],
    }).compile();
    service = moduleRef.get(GroupsService);
  });

  describe('listGroups', () => {
    it('returns circles newest first, paginated', async () => {
      const old = aCircle({ createdAt: new Date('2026-12-01T00:00:00Z') });
      const mid = aCircle({ createdAt: new Date('2026-12-10T00:00:00Z') });
      const recent = aCircle({ createdAt: new Date('2026-12-18T00:00:00Z') });
      for (const c of [old, mid, recent]) await repos.circles.upsert(c);

      expect(await service.listGroups({ limit: 2, offset: 0 })).toEqual([recent, mid]);
      expect(await service.listGroups({ limit: 2, offset: 2 })).toEqual([old]);
    });
  });

  describe('getGroup', () => {
    it('throws NotFoundException for an unknown circle', async () => {
      await expect(service.getGroup(aCircle().address)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('returns the circle with members in rotation order and cycles oldest first', async () => {
      const circle = aCircle({ status: 'active', currentCycle: 2, memberCount: 2 });
      await repos.circles.upsert(circle);
      const second = aMember({ circleAddress: circle.address, position: 1 });
      const first = aMember({ circleAddress: circle.address, position: 0 });
      await repos.members.upsert(second);
      await repos.members.upsert(first);
      const cycle2 = aCycle({ circleAddress: circle.address, number: 2 });
      const cycle1 = aCycle({ circleAddress: circle.address, number: 1, settled: true });
      await repos.cycles.upsert(cycle2);
      await repos.cycles.upsert(cycle1);
      // Another circle's data must not leak in.
      await repos.members.upsert(aMember());

      expect(await service.getGroup(circle.address)).toEqual({
        ...circle,
        members: [first, second],
        cycles: [cycle1, cycle2],
      });
    });
  });

  describe('getActivity', () => {
    it('throws NotFoundException for an unknown circle', async () => {
      await expect(service.getActivity(aCircle().address, 10)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it("returns the circle's events newest first, up to the limit", async () => {
      const circle = aCircle();
      await repos.circles.upsert(circle);
      const e1 = aChainEvent({ circleAddress: circle.address, ledger: 10 });
      const e2 = aChainEvent({ circleAddress: circle.address, ledger: 20 });
      const e3 = aChainEvent({ circleAddress: circle.address, ledger: 30 });
      for (const e of [e1, e2, e3, aChainEvent()]) await repos.events.record(e);

      expect(await service.getActivity(circle.address, 2)).toEqual([e3, e2]);
    });
  });
});
