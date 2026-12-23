import { type INestApplication, VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { ApiExceptionFilter } from './common/http/api-exception.filter.js';
import { ApiValidationPipe } from './common/validation/api-validation.pipe.js';

/** Current API version: every API route is served under `/v1`. */
export const API_VERSION = '1';

/** Largest JSON body accepted. API bodies are a few hundred bytes. */
export const JSON_BODY_LIMIT = '16kb';

export interface AppOptions {
  /** Proxies in front of the app, for the real client IP. See TRUST_PROXY. */
  trustProxy?: number;
}

/**
 * App-wide HTTP settings, shared by main.ts and the e2e tests so both run
 * the app the same way.
 */
export function configureApp<T extends INestApplication>(app: T, options: AppOptions = {}): T {
  const express = app as unknown as NestExpressApplication;
  // Parses cookies, so SessionGuard can read the session cookie.
  app.use(cookieParser());
  // Small bodies only: anything larger is rejected with 413.
  express.useBodyParser('json', { limit: JSON_BODY_LIMIT });
  if (options.trustProxy) {
    express.set('trust proxy', options.trustProxy);
  }
  // /v1/... for every API route. The health check opts out (VERSION_NEUTRAL),
  // and the docs are mounted outside the router, so both stay unversioned.
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: API_VERSION });
  // Validates every @Param/@Query/@Body that declares a schema, answering 400
  // with field-level errors.
  app.useGlobalPipes(new ApiValidationPipe());
  // One error body for every failure: { statusCode, error, message, errors? }.
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  return app;
}
