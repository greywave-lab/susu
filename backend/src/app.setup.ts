import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';

/**
 * App-wide HTTP settings, shared by main.ts and the e2e tests so both run
 * the app the same way.
 */
export function configureApp(app: INestApplication): INestApplication {
  // Validates every @Param/@Query/@Body that declares a schema.
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.enableShutdownHooks();
  return app;
}
