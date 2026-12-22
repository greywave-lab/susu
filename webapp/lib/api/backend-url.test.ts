import { describe, expect, it } from 'vitest';
import {
  apiRewrites,
  backendUrl,
  DEPLOYED_BACKEND_URL,
  LOCAL_BACKEND_URL,
} from './backend-url.mjs';

describe('backendUrl', () => {
  it('uses BACKEND_URL when set, without a trailing slash', () => {
    expect(backendUrl({ BACKEND_URL: ' https://api.example.com/ ', VERCEL: '1' })).toBe(
      'https://api.example.com',
    );
  });

  it('uses the Render service on Vercel', () => {
    expect(backendUrl({ VERCEL: '1' })).toBe(DEPLOYED_BACKEND_URL);
    expect(DEPLOYED_BACKEND_URL).toBe('https://susu-service.onrender.com');
  });

  it('uses localhost:4000 elsewhere', () => {
    expect(backendUrl({})).toBe(LOCAL_BACKEND_URL);
    expect(backendUrl({ BACKEND_URL: '' })).toBe('http://localhost:4000');
  });
});

describe('apiRewrites', () => {
  it('forwards every /api path to the backend', () => {
    expect(apiRewrites('https://api.example.com')).toEqual([
      { source: '/api/:path*', destination: 'https://api.example.com/:path*' },
    ]);
  });
});
