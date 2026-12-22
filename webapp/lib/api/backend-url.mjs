// Where the webapp's /api proxy sends requests. Plain JavaScript so that
// next.config.mjs can import it.

/** The backend on Render, used by Vercel builds when BACKEND_URL isn't set. */
export const DEPLOYED_BACKEND_URL = 'https://susu-service.onrender.com';

/** The backend in local development (see backend/README.md). */
export const LOCAL_BACKEND_URL = 'http://localhost:4000';

/**
 * The backend's base URL, without a trailing slash: BACKEND_URL when set,
 * otherwise the Render service on Vercel and localhost:4000 elsewhere.
 * Server-side only, and read when the app is built.
 *
 * @param {Record<string, string | undefined>} env
 * @returns {string}
 */
export function backendUrl(env = process.env) {
  const url = env.BACKEND_URL?.trim() || (env.VERCEL ? DEPLOYED_BACKEND_URL : LOCAL_BACKEND_URL);
  return url.replace(/\/+$/, '');
}

/**
 * Rewrites /api/* to the backend, so the browser only ever talks to the
 * webapp's own origin: the backend's session cookie is set on the webapp's
 * domain (first-party), and no CORS is needed.
 *
 * @param {string} backend
 */
export function apiRewrites(backend) {
  return [{ source: '/api/:path*', destination: `${backend}/:path*` }];
}
