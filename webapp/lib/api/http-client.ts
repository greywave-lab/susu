import { API_VERSION } from '@/lib/api/config';
import { ApiError, type FieldError } from '@/lib/api/errors';

/** The transport services depend on, so tests can swap in a fake. */
export interface HttpClient {
  get<T>(path: string): Promise<T>;
  post<T>(path: string, body?: unknown): Promise<T>;
}

/** HttpClient plus the verbs the profile writes need (PATCH, DELETE). */
export interface HttpWriteClient extends HttpClient {
  patch<T>(path: string, body?: unknown): Promise<T>;
  delete<T>(path: string): Promise<T>;
}

export interface HttpClientOptions {
  baseUrl: string;
  /** Injected for tests. Defaults to the global fetch. */
  fetch?: typeof fetch;
}

/**
 * A JSON client for the backend. Prefixes every path with the API version
 * (`/v1`) and sends cookies with every request (`credentials: 'include'`),
 * because the session lives in an httpOnly cookie set by the backend. The
 * webapp never stores tokens itself.
 *
 * Error responses follow the backend's shape,
 * `{ statusCode, error, message, errors?: [{ path, message }] }`, and become
 * an ApiError with the field errors and, for 429, the `Retry-After` delay.
 */
export function createHttpClient({
  baseUrl,
  fetch: fetchImpl,
}: HttpClientOptions): HttpWriteClient {
  const doFetch = fetchImpl ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const root = `${baseUrl.replace(/\/+$/, '')}/${API_VERSION}`;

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
      throw new ApiError('Network error: could not reach the server.', 0);
    }

    if (!response.ok) throw toApiError(response, await readJson(response));
    if (response.status === 204) return undefined as T;
    return (await readJson(response)) as T;
  }

  return {
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    patch: (path, body) => request('PATCH', path, body),
    delete: (path) => request('DELETE', path),
  };
}

/** Turns an error response into an ApiError. Shared with requests that bypass the client. */
export function toApiError(response: Response, payload: unknown): ApiError {
  const body = isRecord(payload) ? payload : {};
  const code = typeof body.error === 'string' ? body.error : undefined;
  const fieldErrors = parseFieldErrors(body.errors);

  if (response.status === 429) {
    const retryAfterSeconds = parseRetryAfter(response.headers.get('Retry-After'));
    const message =
      retryAfterSeconds === undefined
        ? 'Too many requests. Please try again shortly.'
        : `Too many requests. Try again in ${retryAfterSeconds}s.`;
    return new ApiError(message, 429, { code, retryAfterSeconds });
  }

  const message =
    serverMessage(body.message) ??
    fieldErrors[0]?.message ??
    `Request failed with status ${response.status}`;
  return new ApiError(message, response.status, { code, fieldErrors });
}

/** `message` is a string, or (for some validation errors) a list of strings. */
function serverMessage(value: unknown): string | undefined {
  if (typeof value === 'string' && value) return value;
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === 'string');
    return typeof first === 'string' ? first : undefined;
  }
  return undefined;
}

function parseFieldErrors(value: unknown): FieldError[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) =>
    isRecord(item) && typeof item.message === 'string'
      ? [{ path: typeof item.path === 'string' ? item.path : '', message: item.message }]
      : [],
  );
}

/** `Retry-After` in seconds, or as an HTTP date. */
function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds);
  const date = Date.parse(header);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

export async function readJson(response: Response): Promise<unknown> {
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
