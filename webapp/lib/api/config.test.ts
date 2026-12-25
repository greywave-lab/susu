import { afterEach, describe, expect, it, vi } from 'vitest';
import { getApiBaseUrl, getDataSource } from '@/lib/api/config';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('getApiBaseUrl', () => {
  it('defaults to the webapp’s own /api routes', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', '');
    expect(getApiBaseUrl()).toBe('/api');
  });

  it('uses NEXT_PUBLIC_API_BASE_URL when set', () => {
    vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'https://susu-api.onrender.com');
    expect(getApiBaseUrl()).toBe('https://susu-api.onrender.com');
  });
});

describe('getDataSource', () => {
  it('defaults to the backend', () => {
    vi.stubEnv('NEXT_PUBLIC_DATA_SOURCE', '');
    expect(getDataSource()).toBe('api');
  });

  it('uses sample data only when set to "mock"', () => {
    vi.stubEnv('NEXT_PUBLIC_DATA_SOURCE', 'mock');
    expect(getDataSource()).toBe('mock');
    vi.stubEnv('NEXT_PUBLIC_DATA_SOURCE', 'sample');
    expect(getDataSource()).toBe('api');
  });
});
