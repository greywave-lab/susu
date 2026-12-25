import { Keypair, Networks } from '@stellar/stellar-sdk';
import { envSchema } from './env.schema.js';

const valid = {
  DATABASE_URL: 'postgresql://user:pass@db.example.supabase.co:6543/postgres?pgbouncer=true',
  AUTH_SERVER_SECRET_KEY: Keypair.random().secret(),
  JWT_SECRET: 'x'.repeat(32),
};

describe('envSchema', () => {
  it('accepts a minimal valid environment and applies defaults', () => {
    const env = envSchema.parse(valid);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.DATABASE_URL).toBe(valid.DATABASE_URL);
  });

  it('coerces PORT from a string', () => {
    expect(envSchema.parse({ ...valid, PORT: '8080' }).PORT).toBe(8080);
  });

  it('requires DATABASE_URL', () => {
    const { DATABASE_URL: _omit, ...rest } = valid;
    const result = envSchema.safeParse(rest);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error?.issues)).toContain('DATABASE_URL');
  });

  it.each(['not-a-url', 'mysql://user:pass@localhost:3306/db', 'https://example.com'])(
    'rejects a DATABASE_URL that is not a postgres URL: %s',
    (url) => {
      expect(envSchema.safeParse({ ...valid, DATABASE_URL: url }).success).toBe(false);
    },
  );

  it('accepts the postgres:// scheme too', () => {
    expect(
      envSchema.safeParse({ ...valid, DATABASE_URL: 'postgres://u:p@localhost:5432/db' }).success,
    ).toBe(true);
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

  describe('auth and session', () => {
    it('applies the auth defaults', () => {
      const env = envSchema.parse(valid);
      expect(env.STELLAR_NETWORK_PASSPHRASE).toBe(Networks.TESTNET);
      expect(env.AUTH_CHALLENGE_TTL_SECONDS).toBe(300);
      expect(env.JWT_TTL_SECONDS).toBe(3600);
      expect(env.COOKIE_SECURE).toBe(true);
      expect(env.CORS_ORIGINS).toEqual([]);
      expect(env.TRUST_PROXY).toBe(0);
    });

    it.each(['AUTH_SERVER_SECRET_KEY', 'JWT_SECRET'] as const)('requires %s', (key) => {
      const { [key]: _omit, ...rest } = valid;
      const result = envSchema.safeParse(rest);
      expect(result.success).toBe(false);
      expect(JSON.stringify(result.error?.issues)).toContain(key);
    });

    it('rejects an AUTH_SERVER_SECRET_KEY that is not a secret seed', () => {
      const publicKey = Keypair.random().publicKey();
      expect(envSchema.safeParse({ ...valid, AUTH_SERVER_SECRET_KEY: publicKey }).success).toBe(
        false,
      );
    });

    it('rejects a JWT_SECRET shorter than 32 characters', () => {
      expect(envSchema.safeParse({ ...valid, JWT_SECRET: 'short' }).success).toBe(false);
    });

    it.each([
      ['false', false],
      ['true', true],
      ['0', false],
    ])('reads COOKIE_SECURE=%s as %s', (raw, expected) => {
      expect(envSchema.parse({ ...valid, COOKIE_SECURE: raw }).COOKIE_SECURE).toBe(expected);
    });

    it('splits CORS_ORIGINS on commas', () => {
      const env = envSchema.parse({
        ...valid,
        CORS_ORIGINS: 'https://susu.app, http://localhost:3000',
      });
      expect(env.CORS_ORIGINS).toEqual(['https://susu.app', 'http://localhost:3000']);
    });

    it.each(['10', '1000'])('rejects an out-of-range challenge TTL: %s', (ttl) => {
      expect(envSchema.safeParse({ ...valid, AUTH_CHALLENGE_TTL_SECONDS: ttl }).success).toBe(
        false,
      );
    });
  });

  describe('rate limits', () => {
    it('applies the defaults for the stream, writes and uploads limits', () => {
      const env = envSchema.parse(valid);
      expect(env.RATE_LIMIT_STREAM_PER_MINUTE).toBe(10);
      expect(env.RATE_LIMIT_WRITES_PER_MINUTE).toBe(30);
      expect(env.RATE_LIMIT_UPLOADS_PER_MINUTE).toBe(5);
    });
  });

  describe('Supabase Storage', () => {
    it('is optional, with the avatars bucket by default', () => {
      const env = envSchema.parse(valid);
      expect(env.SUPABASE_URL).toBeUndefined();
      expect(env.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
      expect(env.SUPABASE_STORAGE_BUCKET).toBe('avatars');
    });

    it('treats empty values as unset', () => {
      const env = envSchema.parse({ ...valid, SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: ' ' });
      expect(env.SUPABASE_URL).toBeUndefined();
      expect(env.SUPABASE_SERVICE_ROLE_KEY).toBeUndefined();
    });

    it('rejects a SUPABASE_URL that is not a URL', () => {
      expect(envSchema.safeParse({ ...valid, SUPABASE_URL: 'not a url' }).success).toBe(false);
    });

    it('reads the project URL, key and bucket', () => {
      const env = envSchema.parse({
        ...valid,
        SUPABASE_URL: 'https://abcd.supabase.co',
        SUPABASE_SERVICE_ROLE_KEY: 'service-key',
        SUPABASE_STORAGE_BUCKET: 'profile-pictures',
      });
      expect(env.SUPABASE_URL).toBe('https://abcd.supabase.co');
      expect(env.SUPABASE_SERVICE_ROLE_KEY).toBe('service-key');
      expect(env.SUPABASE_STORAGE_BUCKET).toBe('profile-pictures');
    });
  });
});
