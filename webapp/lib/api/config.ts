/**
 * The backend API version. Every request path is prefixed with it
 * (`/api/v1/groups`), except the backend's own unversioned `/health` and
 * `/docs`, which the webapp doesn't call.
 */
export const API_VERSION = 'v1';

/**
 * Where the API lives. Defaults to `/api`, which next.config.mjs rewrites to
 * the backend, so the session cookie stays first-party.
 */
export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || '/api';
}

export type DataSource = 'mock' | 'api';

/**
 * Where profile and activity screens read from: the backend (the default) or
 * sample data when NEXT_PUBLIC_DATA_SOURCE=mock (used by the e2e tests).
 * Circles and contract calls are always real: they read the backend mirror
 * and send transactions to the contracts, whatever this is set to.
 */
export function getDataSource(): DataSource {
  return process.env.NEXT_PUBLIC_DATA_SOURCE === 'mock' ? 'mock' : 'api';
}
