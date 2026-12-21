import { Test } from '@nestjs/testing';
import { testEnv } from '../../test/support/auth.js';
import { AppConfigModule } from './config.module.js';

describe('AppConfigModule', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('fails at startup, naming the variable, when DATABASE_URL is missing', async () => {
    for (const [key, value] of Object.entries(testEnv())) vi.stubEnv(key, value);
    vi.stubEnv('DATABASE_URL', '');

    // Validation may throw while building the module or while compiling it.
    await expect(async () => {
      await Test.createTestingModule({
        imports: [AppConfigModule.forRoot({ envFilePath: [] })],
      }).compile();
    }).rejects.toThrow(/DATABASE_URL/);
  });

  it('starts when the environment is valid', async () => {
    for (const [key, value] of Object.entries(testEnv())) vi.stubEnv(key, value);

    const moduleRef = await Test.createTestingModule({
      imports: [AppConfigModule.forRoot({ envFilePath: [] })],
    }).compile();

    expect(moduleRef).toBeDefined();
  });

  it('fails at startup, naming the variable, when JWT_SECRET is missing', async () => {
    for (const [key, value] of Object.entries(testEnv())) vi.stubEnv(key, value);
    vi.stubEnv('JWT_SECRET', '');

    await expect(async () => {
      await Test.createTestingModule({
        imports: [AppConfigModule.forRoot({ envFilePath: [] })],
      }).compile();
    }).rejects.toThrow(/JWT_SECRET/);
  });
});
