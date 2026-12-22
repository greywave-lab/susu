import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { Env } from './config/env.schema.js';
import { setupApiDocs } from './docs/api-docs.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  configureApp(app, { trustProxy: config.get('TRUST_PROXY', { infer: true }) });

  // The webapp calls the API through its own /api routes, so the session
  // cookie is first-party and no CORS is needed. CORS_ORIGINS opens the API to
  // specific browser origins, with credentials, when that's wanted.
  const origins = config.get('CORS_ORIGINS', { infer: true });
  if (origins.length > 0) {
    app.enableCors({ origin: origins, credentials: true });
  }

  if (config.get('API_DOCS_ENABLED', { infer: true })) {
    setupApiDocs(app);
  }

  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
