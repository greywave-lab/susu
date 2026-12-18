import { ApiError } from '@/lib/api/errors';

/** The transport services depend on, so tests can swap in a fake. */
export interface HttpClient {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
}

export interface HttpClientOptions {
  baseUrl: string;
  /** Injected for tests. Defaults to the global fetch. */
  fetch?: typeof fetch;
}

/**
 * A JSON client for the backend. Sends cookies with every request
 * (`credentials: 'include'`), because the session lives in an httpOnly cookie
 * set by the backend. The webapp never stores tokens itself.
 */
export function createHttpClient({ baseUrl, fetch: fetchImpl }: HttpClientOptions): HttpClient {
  const doFetch = fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const root = baseUrl.replace(/\/+$/, '');

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const url = `${root}/${path.replace(/^\/+/, '')}`;
    let response: Response;
    try {
      response = await doFetch(url, {
        method,
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError('Network error: could not reach the server', 0);
    }

    if (!response.ok) {
      const payload = await readJson(response);
      const message =
        (isRecord(payload) && typeof payload.message === 'string' && payload.message) ||
        `Request failed with status ${response.status}`;
      const code = isRecord(payload) && typeof payload.code === 'string' ? payload.code : undefined;
      throw new ApiError(message, response.status, code);
    }

    if (response.status === 204) return undefined as T;
    return (await readJson(response)) as T;
  }

  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
  };
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
