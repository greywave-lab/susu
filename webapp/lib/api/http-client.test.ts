import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { createHttpClient } from '@/lib/api/http-client';

function jsonResponse(body: unknown, status = 200) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('createHttpClient', () => {
  it('joins the base URL and path and sends cookies', async () => {
    const fetch = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    const http = createHttpClient({ baseUrl: 'https://api.example.com/', fetch });

    await expect(http.get('/groups')).resolves.toEqual({ ok: true });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.example.com/groups');
    expect(init).toMatchObject({ method: 'GET', credentials: 'include' });
    expect(init.body).toBeUndefined();
  });

  it('sends a JSON body on POST', async () => {
    const fetch = vi.fn().mockResolvedValue(jsonResponse({ id: 1 }, 201));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await http.post('auth/verify', { signature: 'abc' });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/auth/verify');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ signature: 'abc' });
  });

  it('returns undefined for 204 No Content', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await expect(http.post('auth/logout')).resolves.toBeUndefined();
  });

  it('throws an ApiError with the server message and code', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ message: 'Not signed in', code: 'UNAUTHORIZED' }, 401));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    const error = await http.get('/me/groups').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 401, code: 'UNAUTHORIZED', message: 'Not signed in' });
    expect((error as ApiError).isUnauthorized).toBe(true);
  });

  it('falls back to a generic message when the error body is not JSON', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('oops', { status: 500 }));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await expect(http.get('/groups')).rejects.toMatchObject({
      status: 500,
      message: 'Request failed with status 500',
    });
  });

  it('turns network failures into an ApiError with status 0', async () => {
    const fetch = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await expect(http.get('/groups')).rejects.toMatchObject({ status: 0 });
  });
});
