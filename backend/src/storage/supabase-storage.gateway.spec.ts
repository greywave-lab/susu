import type { ConfigService } from '@nestjs/config';
import { type Env, envSchema } from '../config/env.schema.js';
import { testEnv } from '../../test/support/auth.js';
import { SIGNED_UPLOAD_TTL_MS, SupabaseStorageGateway } from './supabase-storage.gateway.js';

function gateway(overrides: Record<string, string> = {}) {
  const env: Env = envSchema.parse(
    testEnv({
      SUPABASE_URL: 'https://abcd.supabase.co/',
      SUPABASE_SERVICE_ROLE_KEY: 'service-key',
      ...overrides,
    }),
  );
  const config = { get: (key: keyof Env) => env[key] } as unknown as ConfigService<Env, true>;
  return new SupabaseStorageGateway(config);
}

describe('SupabaseStorageGateway', () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is configured only with both the URL and the service key', () => {
    expect(gateway().configured).toBe(true);
    expect(gateway({ SUPABASE_SERVICE_ROLE_KEY: '' }).configured).toBe(false);
    expect(gateway({ SUPABASE_URL: '' }).configured).toBe(false);
  });

  it('signs an upload with the service key and returns the full URL and token', async () => {
    fetchMock.mockResolvedValue(
      Response.json({ url: '/object/upload/sign/avatars/avatars/G1/a.png?token=tok123' }),
    );
    const now = Date.now();

    const upload = await gateway().createSignedUpload('avatars/G1/a.png');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://abcd.supabase.co/storage/v1/object/upload/sign/avatars/avatars/G1/a.png',
    );
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({
      Authorization: 'Bearer service-key',
      apikey: 'service-key',
    });
    expect(upload.uploadUrl).toBe(
      'https://abcd.supabase.co/storage/v1/object/upload/sign/avatars/avatars/G1/a.png?token=tok123',
    );
    expect(upload.token).toBe('tok123');
    expect(upload.expiresAt.getTime()).toBeGreaterThanOrEqual(now + SIGNED_UPLOAD_TTL_MS);
  });

  it('fails when Storage refuses to sign', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"Bucket not found"}', { status: 400 }));

    await expect(gateway().createSignedUpload('avatars/G1/a.png')).rejects.toThrow('400');
  });

  it('builds public URLs in the configured bucket', () => {
    expect(gateway({ SUPABASE_STORAGE_BUCKET: 'pics' }).publicUrl('avatars/G1/a b.png')).toBe(
      'https://abcd.supabase.co/storage/v1/object/public/pics/avatars/G1/a%20b.png',
    );
    expect(gateway({ SUPABASE_URL: '' }).publicUrl('avatars/G1/a.png')).toBeNull();
  });

  it('deletes a file, treating a missing one as done', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));

    await gateway().remove('avatars/G1/a.png');
    await gateway().remove('avatars/G1/gone.png');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://abcd.supabase.co/storage/v1/object/avatars/avatars/G1/a.png',
    );
    expect(fetchMock.mock.calls[0][1]?.method).toBe('DELETE');
  });

  it('refuses to call Storage when it is not configured', async () => {
    await expect(
      gateway({ SUPABASE_SERVICE_ROLE_KEY: '' }).createSignedUpload('avatars/G1/a.png'),
    ).rejects.toThrow('not configured');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
