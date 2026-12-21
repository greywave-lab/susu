/** Name of the httpOnly cookie that carries the session JWT. */
export const SESSION_COOKIE = 'susu_session';

/**
 * Rate limits, per client IP. The global default covers every route; the
 * sign-in routes are much stricter because each challenge writes a row and
 * each verify does signature checks.
 */
export const RATE_LIMITS = {
  default: { limit: 120, ttl: 60_000 },
  challenge: { limit: 10, ttl: 60_000 },
  verify: { limit: 5, ttl: 60_000 },
} as const;
