# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

The official NestJS agent skills are installed with `npx @nestjs/skills add --agent all`, which also updates them: the mistakes agents make in Nest apps, with recipes checked on the released packages. An agent loads a skill when a task matches it.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

In this project, `src/main.ts` creates the app (through `configureApp` in `src/app.setup.ts`, which the e2e tests share) and listens on `PORT` (default 4000; the webapp uses 3000). `src/app.module.ts` imports `AppConfigModule`, `PersistenceModule` and `ApiModule`; `ApiModule` (`src/api.module.ts`) holds everything HTTP: `ThrottlerModule` with a global `ThrottlerGuard`, `AuthModule`, `GroupsModule` and `MembersModule`. The e2e tests build the same `ApiModule` with in-memory repositories through `test/support/test-app.ts`. Unit tests sit beside the code as `*.spec.ts`; e2e tests (`*.e2e-spec.ts`) and Prisma integration tests (`*.int-spec.ts`, need a database, not run in CI) are in `test/`.

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.

Note: `@nestjs/observe` (telemetry) was removed from this project — it isn't part of the Susu spec and would need an external account. Don't re-add it unless asked.

## Susu-specific layout

- **Database:** Prisma 7 owns the schema (`prisma/schema.prisma`). Change tables only through migrations (`npm run prisma:migrate -- --name ...`), never by hand. The CLI config is `prisma7.config.ts` and uses `DIRECT_URL`; the app connects with `DATABASE_URL` through `PrismaService` and the `@prisma/adapter-pg` driver adapter. The generated client lives in `src/generated/prisma` (gitignored, regenerated on `npm install`). Import it as `../generated/prisma/client.js`.
- **Layering (keep it):** controllers → services → repository interfaces (`src/repositories`, abstract classes used as DI tokens) ← Prisma implementations (`src/persistence/prisma`). Only `src/persistence` and `src/prisma` may import Prisma. Services depend on the abstract repositories, and tests bind the in-memory fakes in `test/support/in-memory.repositories.ts`.
- **Domain types** (`src/domain`) are plain interfaces. Token amounts are decimal strings (contracts use i128); `src/persistence/prisma/mappers.ts` converts rows.
- **Config:** `src/config/env.schema.ts` (zod) is the single list of environment variables; add new ones there and to `.env.example`.
- **Validation:** route params and queries declare zod schemas (`@Param('address', { schema })`), checked by the global `StandardSchemaValidationPipe`. Stellar address schemas are in `src/common/validation`.
- **Routes:** public reads `GET /groups`, `GET /groups/:address`, `GET /groups/:address/activity`, `GET /members/:address`; sign-in `POST /auth/challenge`, `POST /auth/verify`, `POST /auth/logout`, `GET /auth/me`; and `GET /me` (signed in).
- **Auth:** SEP-10 style wallet sign-in in `src/auth` (`ChallengeService` builds and checks challenges with `WebAuth` from `@stellar/stellar-sdk`; nonces are single-use through `AuthChallengeRepository`). The session is a JWT in the httpOnly `susu_session` cookie. Protect routes with the decorators in `src/auth/decorators.ts` (`@Authenticated()`, `@CircleMembersOnly()`, `@CircleInitiatorOnly()`) and read the user with `@CurrentUser()`; circle guards read the `:address` param. Rate limits live in `src/auth/auth.constants.ts`. `@nestjs/jwt` and plain guards are used rather than `@nestjs/authentication`, which needs the websockets and microservices packages as peers.
- **No indexer yet:** the old indexer targeted the removed single contract and was deleted. `feat/backend-indexer-factory` rebuilds it against the factory and group events listed in `contracts/susu-factory/README.md` and `contracts/susu-group/README.md`, writing through the repositories (`ChainEventRepository.record` is idempotent; `IndexerCursorRepository` stores progress).
