import { envSchema } from './env.schema.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@db.example.supabase.co:6543/postgres?pgbouncer=true',
};

describe('envSchema', () => {
  it('accepts a minimal valid environment and applies defaults', () => {
    const env = envSchema.parse(valid);
    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.DATABASE_URL).toBe(valid.DATABASE_URL);
  });

  it('coerces PORT from a string', () => {
    expect(envSchema.parse({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it('requires DATABASE_URL', () => {
    const result = envSchema.safeParse({});
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('DATABASE_URL');
  });

  it.each(['not-a-url', 'mysql://user:pass@localhost:3306/db', 'https://example.com'])(
    'rejects a DATABASE_URL that is not a postgres URL: %s',
    (url) => {
      expect(envSchema.safeParse({ DATABASE_URL: url }).success).toBe(false);
    },
  );

  it('accepts the postgres:// scheme too', () => {
    expect(envSchema.safeParse({ DATABASE_URL: 'postgres://u:p@localhost:5432/db' }).success).toBe(
      true,
    );
  });

  it('validates DIRECT_URL when it is set', () => {
    expect(envSchema.safeParse({ ...valid, DIRECT_URL: 'nope' }).success).toBe(false);
    expect(
      envSchema.safeParse({ ...valid, DIRECT_URL: 'postgresql://u:p@localhost:5432/db' }).success,
    ).toBe(true);
  });

  it.each(['0', '70000', 'abc'])('rejects an invalid PORT: %s', (port) => {
    expect(envSchema.safeParse({ ...valid, PORT: port }).success).toBe(false);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(envSchema.safeParse({ ...valid, NODE_ENV: 'staging' }).success).toBe(false);
  });
});
