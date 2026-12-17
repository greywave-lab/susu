import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { GroupsService } from './groups.service.js';
import { SUPABASE_CLIENT } from '../supabase/supabase.module.js';

function makeQueryBuilder(result: { data: unknown; error: unknown }) {
  const builder: Record<string, (...args: unknown[]) => unknown> = {};
  const methods = ['select', 'eq', 'order', 'limit', 'maybeSingle', 'single'];
  for (const method of methods) {
    builder[method] = () => builder;
  }
  builder.maybeSingle = () => Promise.resolve(result);
  builder.single = () => Promise.resolve(result);
  // `order`/`limit` terminate the chain for list queries in these tests.
  builder.then = (resolve: (value: typeof result) => unknown) => resolve(result);
  return builder;
}

describe('GroupsService', () => {
  it('throws NotFoundException when the group does not exist', async () => {
    const supabase = {
      from: () => makeQueryBuilder({ data: null, error: null }),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [GroupsService, { provide: SUPABASE_CLIENT, useValue: supabase }],
    }).compile();

    const service = moduleRef.get(GroupsService);

    await expect(service.getGroup(999)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('returns the group with its members and cycles', async () => {
    const group = { contract_group_id: 1, status: 'active' };
    const members = [{ wallet_address: 'G...A' }];
    const cycles = [{ cycle_number: 1 }];

    const supabase = {
      from: (table: string) => {
        if (table === 'groups') return makeQueryBuilder({ data: group, error: null });
        if (table === 'members') return makeQueryBuilder({ data: members, error: null });
        if (table === 'cycles') return makeQueryBuilder({ data: cycles, error: null });
        throw new Error(`unexpected table ${table}`);
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [GroupsService, { provide: SUPABASE_CLIENT, useValue: supabase }],
    }).compile();

    const service = moduleRef.get(GroupsService);

    await expect(service.getGroup(1)).resolves.toEqual({ ...group, members, cycles });
  });
});
