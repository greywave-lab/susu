import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';

export interface AppOptions {
  /** Proxies in front of the app, for the real client IP. See TRUST_PROXY. */
  trustProxy?: number;
}

/**
 * App-wide HTTP settings, shared by main.ts and the e2e tests so both run
 * the app the same way.
 */
export function configureApp<T extends INestApplication>(app: T, options: AppOptions = {}): T {
  // Parses cookies, so SessionGuard can read the session cookie.
  app.use(cookieParser());
  if (options.trustProxy) {
    (app as unknown as NestExpressApplication).set('trust proxy', options.trustProxy);
  }
  // Validates every @Param/@Query/@Body that declares a schema.
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
  return app;
}
