import { applyDecorators, type ExecutionContext, SetMetadata } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { SkipThrottle, type ThrottlerOptions } from '@nestjs/throttler';
import type { Env } from '../../config/env.schema.js';

/**
 * Rate limits, per client IP (the real one behind proxies, see TRUST_PROXY).
 *
 * Two throttlers cover every API route: `burst` (per second) and `default`
 * (per minute). The others apply only to routes marked with @RateLimit, on
 * top of the two global ones. Every limit comes from the environment.
 */
export const ROUTE_LIMITS = [
  'reads',
  'challenge',
  'verify',
  'stream',
  'writes',
  'uploads',
] as const;
export type RouteLimit = (typeof ROUTE_LIMITS)[number];

export const THROTTLER_NAMES = ['burst', 'default', ...ROUTE_LIMITS] as const;

const ROUTE_LIMIT_KEY = 'susu:route-limit';
const SECOND = 1000;
const MINUTE = 60 * SECOND;

/** Applies the named extra limit to a route or controller. */
export const RateLimit = (limit: RouteLimit) => SetMetadata(ROUTE_LIMIT_KEY, limit);

/** Exempts a route or controller from every limit (e.g. the health check). */
export const NoRateLimit = () =>
  applyDecorators(SkipThrottle(Object.fromEntries(THROTTLER_NAMES.map((name) => [name, true]))));

function routeLimitOf(context: ExecutionContext): RouteLimit | undefined {
  return (
    Reflect.getMetadata(ROUTE_LIMIT_KEY, context.getHandler()) ??
    Reflect.getMetadata(ROUTE_LIMIT_KEY, context.getClass())
  );
}

/** The throttlers, with limits read from the validated environment. */
export function throttlers(config: ConfigService<Env, true>): ThrottlerOptions[] {
  const get = <K extends keyof Env>(key: K) => config.get(key, { infer: true });
  const perRoute = (name: RouteLimit, limit: number): ThrottlerOptions => ({
    name,
    ttl: MINUTE,
    limit,
    skipIf: (context) => routeLimitOf(context) !== name,
  });
  return [
    { name: 'burst', ttl: SECOND, limit: get('RATE_LIMIT_BURST_PER_SECOND') },
    { name: 'default', ttl: MINUTE, limit: get('RATE_LIMIT_PER_MINUTE') },
    perRoute('reads', get('RATE_LIMIT_READS_PER_MINUTE')),
    perRoute('challenge', get('RATE_LIMIT_CHALLENGE_PER_MINUTE')),
    perRoute('verify', get('RATE_LIMIT_VERIFY_PER_MINUTE')),
    perRoute('stream', get('RATE_LIMIT_STREAM_PER_MINUTE')),
    perRoute('writes', get('RATE_LIMIT_WRITES_PER_MINUTE')),
    perRoute('uploads', get('RATE_LIMIT_UPLOADS_PER_MINUTE')),
  ];
}
