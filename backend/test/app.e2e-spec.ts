import { Test, TestingModule } from '@nestjs/testing';
import { Global, INestApplication, Module } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { GroupsModule } from '../src/groups/groups.module.js';
import { SUPABASE_CLIENT } from '../src/supabase/supabase.module.js';

// Exercises the read API end-to-end against a mocked Supabase client.
// IndexerModule needs real SOROBAN_RPC_URL/CONTRACT_ID env vars (it fails
// fast via ConfigService.getOrThrow if they're missing), so it — and the
// real SupabaseModule — are deliberately left out of this test's module;
// GroupsModule is wired directly against a stub SUPABASE_CLIENT instead.
describe('GroupsController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const group = { contract_group_id: 1, status: 'active' };

    const supabaseStub = {
      from(table: string) {
        let requestedId: number | undefined;
        const builder: Record<string, (...args: unknown[]) => unknown> = {};
        const chain = (...args: unknown[]) => {
          if (args[0] === 'contract_group_id') requestedId = args[1] as number;
          return builder;
        };
        builder.select = chain;
        builder.eq = chain;
        builder.order = chain;
        builder.limit = chain;
        builder.maybeSingle = () => {
          const match = table === 'groups' && requestedId === group.contract_group_id;
          return Promise.resolve({ data: match ? group : null, error: null });
        };
        builder.then = (resolve: (value: unknown) => unknown) => {
          if (table === 'members' || table === 'cycles' || table === 'activity_feed') {
            return resolve({ data: [], error: null });
          }
          return resolve({ data: [group], error: null });
        };
        return builder;
      },
    };

    @Global()
    @Module({
      providers: [{ provide: SUPABASE_CLIENT, useValue: supabaseStub }],
      exports: [SUPABASE_CLIENT],
    })
    class StubSupabaseModule {}

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [StubSupabaseModule, GroupsModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  it('GET /groups/:id returns the group with members and cycles', () => {
    return request(app.getHttpServer())
      .get('/groups/1')
      .expect(200)
      .expect(({ body }) => {
        expect(body.contract_group_id).toBe(1);
        expect(body.members).toEqual([]);
        expect(body.cycles).toEqual([]);
      });
  });

  it('GET /groups/:id 404s for an unknown group', () => {
    return request(app.getHttpServer()).get('/groups/999').expect(404);
  });

  afterEach(async () => {
    await app.close();
  });
});
