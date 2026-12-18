import { Test } from '@nestjs/testing';
import { AppConfigModule } from './config.module.js';

describe('AppConfigModule', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('fails at startup, naming the variable, when DATABASE_URL is missing', async () => {
    vi.stubEnv('DATABASE_URL', '');

    // Validation may throw while building the module or while compiling it.
    await expect(async () => {
      await Test.createTestingModule({
        imports: [AppConfigModule.forRoot({ envFilePath: [] })],
      }).compile();
    }).rejects.toThrow(/DATABASE_URL/);
  });

  it('starts when the environment is valid', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@localhost:5432/db');

    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule.forRoot({ envFilePath: [] })],
    }).compile();

    expect(moduleRef).toBeDefined();
  });
});
