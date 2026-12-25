import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { config, proxy } from '@/proxy';

function request(path: string, cookie?: string) {
  return new NextRequest(new URL(path, 'https://susu.example'), {
    headers: cookie ? { cookie } : {},
  });
}

describe('proxy', () => {
  it('redirects to sign-in without a session cookie', () => {
    const response = proxy(request('/profile'));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('https://susu.example/?signin=1&next=%2Fprofile');
  });

  it('lets requests with a session cookie through', () => {
    const response = proxy(request('/groups/new', 'susu_session=token; theme=dark'));

    expect(response.headers.get('location')).toBeNull();
    expect(response.headers.get('x-middleware-next')).toBe('1');
  });

  it('runs only on the protected pages', () => {
    expect(config.matcher).toEqual(['/profile/:path*', '/groups/new']);
  });
});
