import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { createHttpClient } from '@/lib/api/http-client';

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('createHttpClient', () => {
  it('prefixes the API version, joins the base URL and sends cookies', async () => {
    const fetch = vi.fn().mockResolvedValue(jsonResponse({ ok: true }));
    const http = createHttpClient({ baseUrl: 'https://api.example.com/', fetch });

    await expect(http.get('/groups')).resolves.toEqual({ ok: true });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('https://api.example.com/v1/groups');
    expect(init).toMatchObject({ method: 'GET', credentials: 'include' });
    expect(init.body).toBeUndefined();
  });

  it('sends a JSON body on POST', async () => {
    const fetch = vi.fn().mockResolvedValue(jsonResponse({ id: 1 }, 201));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await http.post('auth/verify', { transaction: 'abc' });

    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe('/api/v1/auth/verify');
    expect(init.method).toBe('POST');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({ transaction: 'abc' });
  });

  it('sends PATCH with a JSON body and DELETE without one', async () => {
    const fetch = vi.fn().mockImplementation(async () => jsonResponse({ ok: true }));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await http.patch('me/profile', { displayName: 'Ada' });
    await http.delete('me/avatar');

    const [patchUrl, patchInit] = fetch.mock.calls[0];
    expect(patchUrl).toBe('/api/v1/me/profile');
    expect(patchInit).toMatchObject({ method: 'PATCH', credentials: 'include' });
    expect(JSON.parse(patchInit.body)).toEqual({ displayName: 'Ada' });
    const [deleteUrl, deleteInit] = fetch.mock.calls[1];
    expect(deleteUrl).toBe('/api/v1/me/avatar');
    expect(deleteInit.method).toBe('DELETE');
    expect(deleteInit.body).toBeUndefined();
  });

  it('returns undefined for 204 No Content', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    await expect(http.post('auth/logout')).resolves.toBeUndefined();
  });

  it('reads the error body: status, error name and message', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ statusCode: 401, error: 'Unauthorized', message: 'Not signed in' }, 401),
      );
    const http = createHttpClient({ baseUrl: '/api', fetch });

    const error = await failure(http.get('/me'));
    expect(error).toMatchObject({ status: 401, code: 'Unauthorized', message: 'Not signed in' });
    expect(error.isUnauthorized).toBe(true);
  });

  it('keeps field-level validation errors for forms', async () => {
    const fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          statusCode: 400,
          error: 'Bad Request',
          message: 'Validation failed',
          errors: [
            { path: 'address', message: 'must be a Stellar account address (G...)' },
            { path: 'limit', message: 'must be at most 100' },
          ],
        },
        400,
      ),
    );
    const http = createHttpClient({ baseUrl: '/api', fetch });

    const error = await failure(http.get('/members/nope'));
    expect(error.isValidation).toBe(true);
    expect(error.message).toBe('Validation failed');
    expect(error.fieldErrors).toHaveLength(2);
    expect(error.fieldError('limit')).toBe('must be at most 100');
    expect(error.fieldError('offset')).toBeUndefined();
  });

  it('uses the first entry when message is a list', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ statusCode: 400, message: ['limit too big', 'x'] }, 400));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    expect((await failure(http.get('/groups'))).message).toBe('limit too big');
  });

  it('turns 429 into a friendly message with the Retry-After delay', async () => {
    const fetch = vi.fn().mockResolvedValue(
      jsonResponse({ statusCode: 429, message: 'ThrottlerException' }, 429, {
        'Retry-After': '12',
      }),
    );
    const http = createHttpClient({ baseUrl: '/api', fetch });

    const error = await failure(http.post('auth/challenge', { address: 'G' }));
    expect(error.isRateLimited).toBe(true);
    expect(error.retryAfterSeconds).toBe(12);
    expect(error.message).toBe('Too many requests. Try again in 12s.');
  });

  it('handles 429 without Retry-After', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 429 }));
    const http = createHttpClient({ baseUrl: '/api', fetch });

    const error = await failure(http.get('/groups'));
    expect(error.retryAfterSeconds).toBeUndefined();
    expect(error.message).toBe('Too many requests. Please try again shortly.');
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
