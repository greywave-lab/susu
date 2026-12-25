import { Global, type INestApplication, Module, type ModuleMetadata } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import { ApiModule } from '../../src/api.module.js';
import { configureApp } from '../../src/app.setup.js';
import { AppConfigModule } from '../../src/config/config.module.js';
import { StorageGateway } from '../../src/storage/storage-gateway.js';
import { testEnv } from './auth.js';
import { FakeStorageGateway } from './fake-storage.gateway.js';
import { inMemoryRepositories } from './in-memory.repositories.js';

export interface TestApp {
  app: INestApplication<App>;
  repos: ReturnType<typeof inMemoryRepositories>;
  /** Avatar storage: a fake, so no Supabase is needed. */
  storage: FakeStorageGateway;
  close: () => Promise<void>;
}

/**
 * The whole HTTP API (routes, auth, rate limits) with the repositories bound
 * to in-memory fakes, so no database is needed. `extra` adds test-only
 * controllers or providers; `beforeInit` runs on the app before it starts,
 * the way main.ts sets up extras such as the API docs. `env` overrides
 * individual environment variables, e.g. to lower a rate limit.
 */
export async function createTestApp(
  extra: Pick<ModuleMetadata, 'controllers'> = {},
  beforeInit?: (app: INestApplication<App>) => void,
  env: Record<string, string> = {},
): Promise<TestApp> {
  for (const [key, value] of Object.entries(testEnv(env))) vi.stubEnv(key, value);

  const repos = inMemoryRepositories();
  const storage = new FakeStorageGateway();

  @Global()
  @Module({ providers: repos.providers, exports: repos.providers.map((p) => p.provide) })
  class InMemoryPersistenceModule {}

  @Module({ controllers: extra.controllers ?? [] })
  class ExtrasModule {}

  const moduleRef = await Test.createTestingModule({
    imports: [
      AppConfigModule.forRoot({ envFilePath: [] }),
      InMemoryPersistenceModule,
      ApiModule,
      ExtrasModule,
    ],
  })
    .overrideProvider(StorageGateway)
    .useValue(storage)
    .compile();

  const app = configureApp(moduleRef.createNestApplication<INestApplication<App>>());
  beforeInit?.(app);
  await app.init();

  return {
    app,
    repos,
    storage,
    close: async () => {
      await app.close();
      vi.unstubAllEnvs();
    },
  };
}
