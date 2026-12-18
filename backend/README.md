# Susu backend

NestJS API that mirrors the Susu contracts' on-chain state into Postgres for
fast reads. The Soroban contracts are the source of truth: this service holds
no funds and makes no decisions. See the [root README](../README.md) and the
[contracts README](../contracts/README.md).

## Status

- **Done:** Prisma schema and first migration, repository layer, config
  validation at startup, and the read API below.
- **Not yet:** the indexer that fills the tables from chain events
  (`feat/backend-indexer-factory`), wallet sign-in and guards
  (`feat/backend-wallet-auth`), rate limiting, uploads and live updates
  (`feat/backend-groups-api`), and Docker/Render deployment
  (`chore/backend-docker-render`). Until the indexer lands, the tables stay
  empty on a fresh database.

## Architecture

Layered so that each layer depends only on the abstractions below it:

```
HTTP controllers (src/groups, src/members)       validate input with zod schemas
        │
Services (GroupsService, MembersService)        business logic, no Prisma
        │  depend on
Repository interfaces (src/repositories)         abstract classes, used as DI tokens
        ▲  implemented by
Prisma repositories (src/persistence/prisma)     the only code that touches Prisma
        │
PrismaService (src/prisma)  ──▶  Postgres (Supabase in production)
```

- **`src/domain/`**: plain TypeScript types (`Circle`, `Member`, `Cycle`,
  `Contribution`, `ChainEvent`, `User`, `IndexerCursor`). Token amounts are
  decimal strings, because the contracts use i128.
- **`src/repositories/`**: one abstract class per aggregate. Services inject
  these, never `PrismaService`.
- **`src/persistence/`**: `PersistenceModule` binds each interface to its
  Prisma implementation. Tests bind in-memory fakes instead
  (`test/support/in-memory.repositories.ts`).
- **`src/config/`**: the zod schema for environment variables, checked at
  startup through `@nestjs/config`.
- **`src/common/validation/`**: shared zod schemas for Stellar addresses and
  pagination.
- **`src/generated/prisma/`**: the generated Prisma Client. Not committed:
  `npm install` regenerates it (`postinstall`), or run `npm run prisma:generate`.

## API

All read-only. Circles are identified by their group contract address (C...),
wallets by their account address (G...). Invalid addresses get a 400.

| Route | Returns |
|---|---|
| `GET /groups?limit=&offset=` | Circles, newest first (`limit` 1–100, default 20) |
| `GET /groups/:address` | One circle with its members (rotation order) and cycles |
| `GET /groups/:address/activity?limit=` | The circle's contract events, newest first (default 50) |
| `GET /members/:address` | A wallet's profile, the circles it belongs to (with its standing in each), and the circles it created |

## Database

Prisma owns the schema. **Every table change goes through a migration** in
`prisma/migrations`. Never edit tables by hand in the Supabase dashboard.

Tables: `users`, `circles`, `members`, `cycles`, `contributions`,
`chain_events` (append-only event log, unique on contract + ledger + tx +
event index, so re-indexing is a no-op) and `indexer_cursors`.

Two connection strings:

| Variable | Used by | Supabase | Local Postgres |
|---|---|---|---|
| `DATABASE_URL` | The app at runtime | Pooled connection (pgbouncer, port **6543**, `?pgbouncer=true`) | `postgresql://USER:PASSWORD@localhost:5432/DATABASE?schema=public` |
| `DIRECT_URL` | The Prisma CLI (migrations) | Direct connection (port **5432**) | Same as `DATABASE_URL` |

Migrations need the direct connection, because the pooler doesn't support
the session features `prisma migrate` relies on. `prisma7.config.ts` points
the CLI at `DIRECT_URL`.

### Local Postgres

Any Postgres 14+ works. Create a user that can create databases (Prisma's
`migrate dev` uses a temporary "shadow" database to check for drift):

```sql
CREATE USER susu_user WITH PASSWORD 'choose-a-password';
ALTER ROLE susu_user CREATEDB;
CREATE DATABASE susu_db OWNER susu_user;
```

Then set both URLs in `.env` to
`postgresql://susu_user:choose-a-password@localhost:5432/susu_db?schema=public`
and apply the migrations:

```bash
npm run prisma:migrate     # prisma migrate dev: applies migrations, checks for drift
```

Or run Postgres in Docker:

```bash
docker run -d --name susu-postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=susu -p 5432:5432 postgres:17-alpine
```

### Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Copy the pooled (6543) and direct (5432) connection strings from
   Settings → Database into `DATABASE_URL` and `DIRECT_URL`.
3. Apply the migrations:

   ```bash
   npm run prisma:deploy      # prisma migrate deploy: applies pending migrations only
   ```

### Changing the schema

1. Edit `prisma/schema.prisma`.
2. `npm run prisma:migrate -- --name describe_the_change` creates a new
   migration and applies it locally.
3. Commit the schema and the new `prisma/migrations/<timestamp>_<name>/`
   folder together.

## How to run

```bash
cd backend
cp .env.example .env    # then fill in, see Database above
npm install             # also generates the Prisma Client
npm run prisma:migrate  # local; use prisma:deploy for Supabase
npm run start:dev
```

Listens on `PORT` (default 3000).

## Scripts

| Command | What it does |
|---|---|
| `npm run start:dev` | Run with reload |
| `npm run build` / `npm run start:prod` | Build to `dist/` and run it |
| `npm test` | Unit tests (in-memory fakes, no database) |
| `npm run test:e2e` | HTTP tests through the real controllers and services, with in-memory repositories (no database) |
| `npm run test:integration` | The Prisma repositories against the database in `DATABASE_URL`. Creates rows with random addresses and deletes them afterwards. Not run in CI |
| `npm run lint` / `npm run format:check` | oxlint and Prettier |
| `npm run prisma:generate` | Regenerate the Prisma Client |
| `npm run prisma:migrate` | `prisma migrate dev` (local) |
| `npm run prisma:deploy` | `prisma migrate deploy` (Supabase / production) |

CI runs lint, format check, unit tests, e2e tests and the build, with no
database.

## Environment variables

Validated at startup by `src/config/env.schema.ts`. See `.env.example`.

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | | Runtime Postgres connection (pooled on Supabase) |
| `DIRECT_URL` | For migrations | | Direct Postgres connection, used by the Prisma CLI |
| `PORT` | No | `3000` | HTTP port |
| `NODE_ENV` | No | `development` | `development`, `production` or `test` |
