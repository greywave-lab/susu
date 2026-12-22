# Susu backend

NestJS API that mirrors the Susu contracts' on-chain state into Postgres for
fast reads. The Soroban contracts are the source of truth: this service holds
no funds and makes no decisions. See the [root README](../README.md) and the
[contracts README](../contracts/README.md).

## Status

- **Done:** Prisma schema and migrations, repository layer, config
  validation at startup, the read API, wallet sign-in with a cookie session,
  route guards, rate limiting, a health check, and a Docker image with a
  Render Blueprint that applies migrations on each release.
- **Not yet:** the indexer that fills the tables from chain events
  (`feat/backend-indexer-factory`), and uploads and live updates
  (`feat/backend-groups-api`). Until the indexer lands, the circle tables
  stay empty on a fresh database.

## Architecture

Layered so that each layer depends only on the abstractions below it:

```
HTTP controllers (src/auth, src/groups,          validate input with zod schemas,
                  src/members)                  guards check the session
        │
Services (AuthService, GroupsService, ...)        business logic, no Prisma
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
- **`src/auth/`**: wallet sign-in (challenge, verify, session JWT), the
  session cookie, and the guards and decorators other modules use.
- **`src/config/`**: the zod schema for environment variables, checked at
  startup through `@nestjs/config`.
- **`src/common/validation/`**: shared zod schemas for Stellar addresses and
  pagination.
- **`src/generated/prisma/`**: the generated Prisma Client. Not committed:
  `npm install` regenerates it (`postinstall`), or run `npm run prisma:generate`.

## API

Circles are identified by their group contract address (C...), wallets by
their account address (G...). Invalid addresses get a 400.

**Interactive docs:** the Swagger UI is at
[`/docs`](http://localhost:4000/docs) (on Render,
`https://susu-service.onrender.com/docs`) and the OpenAPI 3 JSON at
`/docs/json`, for client generators or Postman. The document is built from the
controllers: parameters and request bodies come from the same zod schemas
that validate them, and response shapes from `src/docs/api-schemas.ts`.
Signed-in routes are marked with the `susu_session` cookie. Set
`API_DOCS_ENABLED=false` to turn the docs off.

### Public reads

| Route | Returns |
|---|---|
| `GET /groups?limit=&offset=` | Circles, newest first (`limit` 1–100, default 20) |
| `GET /groups/:address` | One circle with its members (rotation order) and cycles |
| `GET /groups/:address/activity?limit=` | The circle's contract events, newest first (default 50) |
| `GET /members/:address` | A wallet's profile, the circles it belongs to (with its standing in each), and the circles it created |

### Wallet sign-in

| Route | Body | Returns |
|---|---|---|
| `POST /auth/challenge` | `{ "address": "G..." }` | `{ transaction, networkPassphrase, expiresAt }`: a challenge for the wallet to sign |
| `POST /auth/verify` | `{ "transaction": "<signed XDR>" }` | Sets the session cookie. Returns `{ walletAddress, profile, expiresAt }` |
| `POST /auth/logout` | | Clears the session cookie (204) |
| `GET /auth/me` | | The signed-in wallet and its profile. 401 without a session |
| `GET /me` | | The signed-in wallet's circles, created circles and profile (same shape as `GET /members/:address`) |

### Health

| Route | Returns |
|---|---|
| `GET /health` | 200 `{ "status": "ok", "info": { "database": { "status": "up" } }, ... }` when the app can query the database within 3 seconds, otherwise 503 with `"status": "error"`. Never cached and not rate-limited. Render polls it before a release takes traffic |

## Authentication

Sign-in follows [SEP-10](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0010.md):
the wallet proves it controls an address by signing a transaction, not a
message. The webapp connects wallets through Stellar Wallets Kit (Varial,
which is Freighter's new name, LOBSTR, WalletConnect), and every one of them
can sign transactions; not all can sign arbitrary messages.

```
webapp                                  backend                              database
  │ POST /auth/challenge {address} ───────▶│ build challenge tx, server-signed:
  │                                        │  source = server key, sequence 0,
  │                                        │  manageData "<home domain> auth" = random nonce,
  │                                        │  op source = wallet, valid for 5 minutes
  │                                        │ store nonce ─────────────────────▶ auth_challenges
  │◀──────────── {transaction, networkPassphrase, expiresAt}
  │ wallet.signTransaction(transaction)
  │ POST /auth/verify {signed transaction} ▶│ check server signature, network, domains,
  │                                        │  time bounds, wallet signature
  │                                        │ mark nonce used (once, unexpired) ─▶ auth_challenges
  │                                        │ create user if new ──────────────▶ users
  │◀──── Set-Cookie: susu_session=<JWT>; HttpOnly; Secure; SameSite=Lax
  │ later requests carry the cookie ──────▶│ SessionGuard verifies the JWT
```

- **The challenge can never be submitted** to the network: it has sequence
  number 0 and comes from the server's key, which needs no on-chain account.
- **Single use:** each challenge's nonce is stored in `auth_challenges` and
  marked used with one conditional `UPDATE`, so a captured signed challenge
  can't be replayed, even by two requests at once or across app instances.
  Expired rows are pruned whenever a new challenge is issued.
- **Session:** a JWT (HS256, `sub` = wallet address) in the `susu_session`
  cookie: `HttpOnly` (page scripts can't read it), `SameSite=Lax` (not sent on
  cross-site POSTs), `Secure` unless `COOKIE_SECURE=false` for local http, and
  `Max-Age` = `JWT_TTL_SECONDS` (1 hour by default). There's no refresh: the
  wallet signs in again when it expires. The webapp never stores the token.
- **The webapp calls the API through its own `/api` route handlers**, which
  forward to this backend, so the cookie belongs to the webapp's domain. CORS
  is off unless `CORS_ORIGINS` lists browser origins.

### Guards

Defined in `src/auth/guards`, applied with the decorators in
`src/auth/decorators.ts`:

| Decorator | Guards | Lets through |
|---|---|---|
| `@Authenticated()` | `SessionGuard` | Any signed-in wallet (else 401) |
| `@CircleMembersOnly()` | `SessionGuard`, `CircleMemberGuard` | Members of the circle in the `:address` param (else 403) |
| `@CircleInitiatorOnly()` | `SessionGuard`, `CircleInitiatorGuard` | The wallet that created the circle in `:address` (else 403, or 404 if unknown) |

`@CurrentUser()` injects `{ walletAddress }` into a guarded handler. Public
reads stay public.

### Rate limits

`@nestjs/throttler`, per client IP, in `src/auth/auth.constants.ts`:

| Routes | Limit |
|---|---|
| Everything | 120 requests a minute |
| `POST /auth/challenge` | 10 a minute |
| `POST /auth/verify` | 5 a minute |

Over the limit gets a 429. Behind proxies (Render, the webapp's `/api`
proxy), set `TRUST_PROXY` to the number of hops so the limit applies to the
real client IP from `X-Forwarded-For`, not the proxy's.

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

To keep the tables in a Postgres schema other than `public` (for example,
one assigned to Susu in a shared Supabase database), add `?schema=NAME` to
`DATABASE_URL`, and to `DIRECT_URL` if set. Migrations and the running app
both read it from the URL; `src/prisma/connection-options.ts` passes it to the
pg driver adapter, which doesn't read it from the URL itself.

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

Listens on `PORT` (default 4000, so it doesn't clash with the webapp on
3000).

Try sign-in from the command line (the challenge comes back for a wallet to
sign):

```bash
curl -s -X POST localhost:4000/auth/challenge \
  -H 'content-type: application/json' \
  -d '{"address":"G...your wallet address..."}'
```

## Run with Docker

The `Dockerfile` builds the same image Render runs. It has three stages: one
compiles the app, one installs runtime dependencies only, and a slim final
image runs as the unprivileged `node` user. On start,
`docker-entrypoint.sh` applies pending migrations (`prisma migrate deploy`,
over `DIRECT_URL`, or `DATABASE_URL` when that isn't set) and then starts
the app. The app listens, and the health
check passes, only after migrations succeed.

```bash
cd backend
docker build -t susu-backend .
docker run --rm --env-file .env -p 4000:4000 susu-backend
curl localhost:4000/health
```

Inside a container, `localhost` is the container itself. To use Postgres on
your machine, run with `--network host` (Linux), or point `DATABASE_URL` and
`DIRECT_URL` at `host.docker.internal` (Docker Desktop). Docker reads
`--env-file` values literally, so write them without quotes.

Set `RUN_MIGRATIONS=false` to start without applying migrations.

## Deploy to Render

`render.yaml` at the repo root is a Render Blueprint for one Docker web
service, `susu-backend`. It sets the health check path and the
non-secret variables, has Render generate `JWT_SECRET`, and deploys only
when backend files change on `main` and CI passes.

1. Apply the Supabase migrations once, or let the first deploy do it (see
   [Supabase](#supabase)).
2. In Render: **New → Blueprint**, connect `greywave-lab/susu`, and apply.
3. Render asks for the `sync: false` values:
   - `DATABASE_URL`: the Supabase connection string. One URL is enough: the
     migrations use it too when `DIRECT_URL` isn't set. It must be the
     direct or **session pooler** URL (port 5432), because migrations can't
     run through the transaction pooler (port 6543). The session pooler
     also works over IPv4, which Render needs.
   - `AUTH_SERVER_SECRET_KEY`: a fresh secret seed, not one used elsewhere
     (`stellar keys generate susu-auth-prod && stellar keys secret susu-auth-prod`)
   - `AUTH_HOME_DOMAIN`: the webapp's domain, e.g. `susu.vercel.app`
   - `AUTH_WEB_AUTH_DOMAIN`: this service's domain, e.g.
     `susu-backend.onrender.com`
4. Wait for the first deploy: the log shows the migrations, then the app
   starting. Then `curl https://<service>.onrender.com/health`.

Each later release builds the image, applies new migrations as the container
starts, and goes live once `/health` returns 200. A failed migration stops
the container, so Render keeps the previous release running.

Notes:

- **Free plan:** the service sleeps after 15 minutes without traffic and the
  next request waits about a minute for it to wake. Paid plans stay up.
- **Pre-deploy command (paid plans):** to run migrations once per release
  instead of on every container start, set the service's pre-deploy command
  to `./node_modules/.bin/prisma migrate deploy` and add
  `RUN_MIGRATIONS=false`.
- **`TRUST_PROXY`** is `1` for Render's proxy. Raise it to `2` once the
  webapp's `/api` routes proxy to this service.
- **Supabase direct connection:** it is IPv6 only unless the project has the
  IPv4 add-on, so from Render use the session pooler URL (port 5432 on the
  `pooler.supabase.com` host).
- **Two URLs (optional):** to serve traffic through the transaction pooler,
  set `DATABASE_URL` to it (port 6543, `?pgbouncer=true`) and add
  `DIRECT_URL` (session pooler, port 5432) in the dashboard for migrations.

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
database. A second job builds the Docker image and starts it against a
Postgres service, checking that migrations apply and `/health` returns 200.

## Environment variables

Validated at startup by `src/config/env.schema.ts`. See `.env.example`.

| Variable | Required | Default | Description |
|---|---|---|---|
| `DATABASE_URL` | Yes | | Runtime Postgres connection (pooled on Supabase) |
| `DIRECT_URL` | No | `DATABASE_URL` | Direct Postgres connection for the Prisma CLI (migrations). Falls back to `DATABASE_URL` |
| `PORT` | No | `4000` | HTTP port. 4000 so it doesn't clash with the webapp on 3000 |
| `NODE_ENV` | No | `development` | `development`, `production` or `test` |
| `AUTH_SERVER_SECRET_KEY` | Yes | | Secret seed (S...) that signs sign-in challenges. Needs no funded account. Generate one with `stellar keys generate susu-auth && stellar keys secret susu-auth` |
| `STELLAR_NETWORK_PASSPHRASE` | No | testnet | Network the challenges are built for |
| `AUTH_HOME_DOMAIN` | No | `localhost` | Domain named in the challenge, e.g. the webapp's domain |
| `AUTH_WEB_AUTH_DOMAIN` | No | `localhost` | Domain of the service issuing challenges, e.g. the backend's domain |
| `AUTH_CHALLENGE_TTL_SECONDS` | No | `300` | How long a challenge can be signed and sent back (30–900) |
| `JWT_SECRET` | Yes | | Signs session JWTs. At least 32 characters: `openssl rand -base64 48` |
| `JWT_TTL_SECONDS` | No | `3600` | Session length (60 seconds to 7 days) |
| `COOKIE_SECURE` | No | `true` | Set `false` only for local development over http |
| `CORS_ORIGINS` | No | empty | Comma-separated browser origins allowed to call the API directly with credentials. Empty means no CORS |
| `TRUST_PROXY` | No | `0` | Proxy hops in front of the app, for the real client IP in rate limits |
| `API_DOCS_ENABLED` | No | `true` | Serve the Swagger UI at `/docs` and the OpenAPI JSON at `/docs/json` |
| `RUN_MIGRATIONS` | No | `true` | Docker only: apply pending migrations when the container starts. Read by `docker-entrypoint.sh`, not by the app |
