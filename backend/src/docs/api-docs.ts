import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject, SwaggerModule } from '@nestjs/swagger';
import { SESSION_COOKIE } from '../auth/auth.constants.js';

/** Where the Swagger UI is served. The JSON document is at `${API_DOCS_PATH}/json`. */
export const API_DOCS_PATH = 'docs';

/** Name of the cookie security scheme, used by @ApiCookieAuth on signed-in routes. */
export const SESSION_AUTH = 'session';

/** Builds the OpenAPI document from the app's controllers and their decorators. */
export function createApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Susu API')
    .setDescription(
      [
        'Read API and wallet sign-in for Susu, a rotating savings circle on Stellar Soroban.',
        'The contracts are the source of truth; this API mirrors their state for fast reads.',
        '',
        'Sign in: POST /auth/challenge, sign the returned transaction with the wallet, then',
        `POST /auth/verify. The session is an httpOnly \`${SESSION_COOKIE}\` cookie, sent`,
        'automatically by the browser on later requests.',
      ].join('\n'),
    )
    .setVersion('0.1.0')
    .addCookieAuth(
      SESSION_COOKIE,
      { type: 'apiKey', in: 'cookie', name: SESSION_COOKIE },
      SESSION_AUTH,
    )
    .build();
  return SwaggerModule.createDocument(app, config);
}

/** Serves the Swagger UI at /docs and the OpenAPI JSON at /docs/json. */
export function setupApiDocs(app: INestApplication): void {
  SwaggerModule.setup(API_DOCS_PATH, app, () => createApiDocument(app), {
    jsonDocumentUrl: `${API_DOCS_PATH}/json`,
    customSiteTitle: 'Susu API',
    swaggerOptions: { withCredentials: true },
  });
}
