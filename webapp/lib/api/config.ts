/**
 * Where the API lives. Defaults to `/api`, which next.config.mjs rewrites to
 * the backend, so the session cookie stays first-party.
 */
export function getApiBaseUrl(): string {
  return process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || '/api';
}

export type DataSource = 'mock' | 'api';

/**
 * Whether services read sample data or the backend. Stays on `mock` until
 * the backend is deployed; set NEXT_PUBLIC_DATA_SOURCE=api to switch.
 */
export function getDataSource(): DataSource {
  return process.env.NEXT_PUBLIC_DATA_SOURCE === 'api' ? 'api' : 'mock';
}
