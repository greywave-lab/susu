# Susu backend

NestJS API that mirrors the Susu contracts' on-chain state into Postgres for
fast reads. The Soroban contracts are the source of truth: this service holds
no funds and makes no decisions. See the [root README](../README.md) and the
[contracts README](../contracts/README.md).

## Status

- **Done:** Prisma schema and migrations, repository layer, config
  validation at startup, the read API, wallet sign-in with a cookie session,
  route guards, rate limiting, a health check, a Docker image with a
  Render Blueprint that applies migrations on each release, and the chain
  indexer (see [Indexer](#indexer)), including first-due dates and
  invite-only circles. Members, cycles, wallet activity, reputation and
  group contract IDs; profiles with avatars through Supabase Storage signed
  uploads; live updates over server-sent events.
- **Not yet:** a shared event bus for running more than one instance (see
  [Live updates](#live-updates)).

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

**Versioned:** every API route is under **`/v1`** (URI versioning, set in
`src/app.setup.ts`). Only the health check (`/health`, Render's health check
path) and the docs (`/docs`, `/docs/json`) are unversioned. A breaking change
ships as `/v2` next to `/v1`.

Circles are identified by their group contract address (C...), wallets by
their account address (G...). Invalid addresses get a 400.

**Errors** all have one body:

```json
{ "statusCode": 400, "error": "Bad Request", "message": "Invalid param",
  "errors": [{ "path": "address", "message": "must be a Stellar account address (G...)" }] }
```

`errors` lists field-level problems on validation failures (400): `path` is
the route param, query key or body field. Bodies are strict (unknown fields
are a 400, reported at `body`) and at most 16 kB (larger is a 413). Unexpected
failures are a plain 500 with no internals; the details go to the log.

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
| `GET /v1/groups?limit=&offset=` | Open circles, newest first (`limit` 1–100, default 20; `offset` ≥ 0). Invite-only circles are left out |
| `GET /v1/groups/:address` | One circle (open or invite-only) with its members (rotation order) and cycles |
| `GET /v1/groups/:address/members` | The circle's members, in rotation order |
| `GET /v1/groups/:address/cycles` | The circle's cycles so far, oldest first |
| `GET /v1/groups/:address/activity?limit=` | The circle's contract events, newest first (`limit` 1–100, default 50) |
| `GET /v1/groups/:address/invites` | Wallets currently invited to an invite-only circle: `[{ walletAddress, invitedAt }]` |
| `GET /v1/members/:address` | A wallet's profile, the circles it belongs to (with its standing in each), the circles it created, `groupContractIds` and `reputation` (below) |
| `GET /v1/members/:address/activity?limit=&before=` | Contract events of every circle the wallet belongs to or created, newest first (`limit` 1–100, default 50). `before=<ledger>` pages back: only events from earlier ledgers |
| `GET /v1/events/stream?circle=` | Live updates as server-sent events (see [Live updates](#live-updates)) |

Circles include `firstDue` (ISO time cycle 1's contributions are due, or
`null`) and `inviteOnly`. Invite-only means only invited wallets can join;
membership and amounts are still public on-chain.

A wallet's **`groupContractIds`** are the addresses of every circle it
belongs to or created, once each, newest first. Its **`reputation`** comes
from the mirrored contract state:

| Field | Counts |
|---|---|
| `circlesJoined` | Circles the wallet is a member of |
| `circlesCompleted` | Of those, circles that ran to completion |
| `cyclesCompleted` | Settled cycles the wallet paid into |
| `contributionsMade` | Contributions paid, in all circles |
| `missedPayments` | Cycles it failed to pay for (each covered from its stake) |
| `payoutsReceived` | Circles that paid it its pot |

Profiles (`profile` here, and in sign-in and `/me` responses) carry
`avatarUrl`: the avatar's public URL, or `null`.

### Wallet sign-in

| Route | Body | Returns |
|---|---|---|
| `POST /v1/auth/challenge` | `{ "address": "G..." }` | `{ transaction, networkPassphrase, expiresAt }`: a challenge for the wallet to sign |
| `POST /v1/auth/verify` | `{ "transaction": "<signed base64 XDR>" }` | Sets the session cookie. Returns `{ walletAddress, profile, expiresAt }` |
| `POST /v1/auth/logout` | | Clears the session cookie (204) |
| `GET /v1/auth/me` | | The signed-in wallet and its profile. 401 without a session |
| `GET /v1/me` | | The signed-in wallet's circles, created circles, profile, group contract IDs and reputation (same shape as `GET /v1/members/:address`) |

### Profile (signed in)

| Route | Body | Returns |
|---|---|---|
| `PATCH /v1/me/profile` | `{ "displayName": "Ada" }` (1–40 characters, trimmed, no control characters; `null` clears it) | The profile |
| `POST /v1/me/avatar/upload-url` | `{ "contentType": "image/png" \| "image/jpeg" \| "image/webp", "size": <bytes, at most 2 MiB> }` | `{ uploadUrl, path, token, expiresAt }` |
| `POST /v1/me/avatar` | `{ "path": "<path from upload-url>" }` | The profile, with the new `avatarUrl`. Deletes the avatar it replaces |
| `DELETE /v1/me/avatar` | | The profile, without an avatar. Deletes the file |

An avatar change takes three steps, so the image never passes through the
backend:

1. `POST /v1/me/avatar/upload-url` → a Supabase Storage **signed upload URL**
   (valid 2 hours) for a new file at `avatars/<wallet>/<uuid>.<ext>`.
2. The browser `PUT`s the image to `uploadUrl` with its `Content-Type`.
3. `POST /v1/me/avatar` with `path`. Only paths in the wallet's own folder
   are accepted.

Without `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` the avatar routes
answer 503 (`Avatar uploads are not configured`) and `avatarUrl` is `null`.
To set it up, in the Supabase dashboard create a **public** bucket named
`avatars` (or set `SUPABASE_STORAGE_BUCKET`), with a 2 MB file size limit and
allowed types `image/png, image/jpeg, image/webp`, then set the two variables
from Project Settings → API (the **service_role** key; it stays on the
server).

### Live updates

`GET /v1/events/stream` is a `text/event-stream` that stays open. Use
`EventSource`, which reconnects by itself:

```js
const events = new EventSource('/api/v1/events/stream?circle=C...');
events.addEventListener('chain_event', (e) => refetch(JSON.parse(e.data)));
events.addEventListener('circle_updated', () => refetch());
```

| Message | When | `data` |
|---|---|---|
| `chain_event` (with `id: <ledger>-<txHash>-<eventIndex>`) | The indexer stored a new contract event | The ChainEvent, as in the activity routes |
| `circle_updated` | The check job repaired a circle | `{ "address": "C..." }` |
| `: ping` (comment) | Every 25 s while idle | |

`circle` (repeatable, at most 20) limits the stream to those circles; without
it, every event is sent. Events are published only after the indexer's
transaction commits, so treat any message as a cue to refetch from the REST
routes. The bus is in-process (`InProcessLiveEventBus`): fine for the single
Render instance. Running several instances needs a shared bus (Postgres
`LISTEN/NOTIFY` or Redis) behind the same `LiveEventBus` interface.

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

`@nestjs/throttler`, per client IP, set up in `src/common/rate-limit/`. Every
limit comes from the environment (defaults below):

| Routes | Default | Variable |
|---|---|---|
| Every API route | 20 a second | `RATE_LIMIT_BURST_PER_SECOND` |
| Every API route | 120 a minute | `RATE_LIMIT_PER_MINUTE` |
| `GET /v1/groups`, `/members`, `/cycles`, `/activity`, `/invites`, `/v1/members/:address/activity` (list reads) | 60 a minute | `RATE_LIMIT_READS_PER_MINUTE` |
| `POST /v1/auth/challenge` (writes a row) | 10 a minute | `RATE_LIMIT_CHALLENGE_PER_MINUTE` |
| `POST /v1/auth/verify` (checks signatures) | 5 a minute | `RATE_LIMIT_VERIFY_PER_MINUTE` |
| `GET /v1/events/stream` (new connections) | 10 a minute | `RATE_LIMIT_STREAM_PER_MINUTE` |
| `PATCH /v1/me/profile`, `POST`/`DELETE /v1/me/avatar` | 30 a minute | `RATE_LIMIT_WRITES_PER_MINUTE` |
| `POST /v1/me/avatar/upload-url` | 5 a minute | `RATE_LIMIT_UPLOADS_PER_MINUTE` |

Route limits apply on top of the two global ones; mark a route with
`@RateLimit('reads' | 'challenge' | 'verify' | 'stream' | 'writes' | 'uploads')`.
A live stream counts once, when it connects. `/health` and the docs are
never limited (`@NoRateLimit()`). Over a limit gets a 429 with a
`Retry-After` header (seconds) and the standard error body.

Behind proxies, set `TRUST_PROXY` to the number of hops so limits apply to
the real client IP from `X-Forwarded-For`, not the proxy's: `1` on Render
alone, **`2` once the webapp on Vercel proxies `/api` to the backend** (the
current setup).

## Database

Prisma owns the schema. **Every table change goes through a migration** in
`prisma/migrations`. Never edit tables by hand in the Supabase dashboard.

Tables: `users`, `circles`, `members`, `cycles`, `contributions`,
`circle_invites`, `chain_events` (append-only event log, unique on contract +
ledger + tx + event index, so re-indexing is a no-op) and `indexer_cursors`.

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

## Indexer

`src/indexer` keeps the database in step with the contracts. It is a module
inside this backend (not a separate service), started on timers by
`@nestjs/schedule` when `INDEXER_ENABLED=true` and `FACTORY_CONTRACT_ID` is
set. It reads the chain through the `ChainSource` port; `SorobanChainSource`
implements it over Soroban RPC (`getEvents`, and read-only contract calls by
simulation).

Every `INDEXER_POLL_INTERVAL_MS`:

1. **Factory stream.** Pages through the factory's events with a paging
   cursor saved in `indexer_cursors` (stream `factory`). Each `group_created`
   registers the circle from the `GroupConfig` in the event (token, amount,
   cycle length, max members, `first_due`, `invite_only`).
2. **Group streams.** Pages through the events of every known circle, 25
   contracts per `getEvents` request (5 filters of 5 ids), from the ledger
   after the last finished one up to the ledger the factory stream reached.
   The cap means a circle's first events (in the ledger it was created) are
   never read before the circle is registered. Progress is saved as stream
   `groups`.
3. **Exactly once.** Each event is appended to `chain_events`, whose unique
   key (contract, ledger, tx, event index) turns a repeat into a no-op. Its
   effects (members, cycles, contributions, circle status and counts,
   invites) are applied only when it was newly recorded, in the same
   database transaction. Re-reading a page changes nothing.

Every `RECONCILE_INTERVAL_MS`, the **check job** (`ReconcilerService`)
re-reads each unfinished circle's config, state, members, current cycle and
invites from its contract, repairs any drift in the database (the chain
wins), and logs what it fixed.

**Gaps.** The RPC only keeps recent events (about a week on testnet). If the
service is down longer than that, the indexer restarts from the oldest ledger
the RPC has and logs a warning; the check job repairs state for circles it
already knows. On Render's free plan the service sleeps after 15 minutes
without traffic, pausing the indexer. A free uptime pinger (for example
UptimeRobot or cron-job.org) calling `/health` every 10 minutes keeps it
awake for a demo.

To run it locally, set `INDEXER_ENABLED=true` and `FACTORY_CONTRACT_ID` (and
`INDEXER_START_LEDGER` to the factory's deploy ledger on a fresh database).

**Testnet deployment:** the factory is
`CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`, deployed on
2026-12-23 in ledger `6406012`. `render.yaml` sets both values
(`FACTORY_CONTRACT_ID`, `INDEXER_START_LEDGER`); the contract ID is public, not
a secret.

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
curl -s -X POST localhost:4000/v1/auth/challenge \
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
- **`TRUST_PROXY`** is `2` in `render.yaml`: Render's proxy plus the
  webapp's `/api` proxy on Vercel. Use `1` if clients call Render directly.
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
| `RATE_LIMIT_BURST_PER_SECOND` | No | `20` | Requests a second per client, every API route |
| `RATE_LIMIT_PER_MINUTE` | No | `120` | Requests a minute per client, every API route |
| `RATE_LIMIT_READS_PER_MINUTE` | No | `60` | List and activity reads a minute per client |
| `RATE_LIMIT_CHALLENGE_PER_MINUTE` | No | `10` | Sign-in challenges a minute per client |
| `RATE_LIMIT_VERIFY_PER_MINUTE` | No | `5` | Sign-in verifications a minute per client |
| `RATE_LIMIT_STREAM_PER_MINUTE` | No | `10` | New live-update (SSE) connections a minute per client |
| `RATE_LIMIT_WRITES_PER_MINUTE` | No | `30` | Profile and avatar changes a minute per client |
| `RATE_LIMIT_UPLOADS_PER_MINUTE` | No | `5` | Signed avatar upload URLs a minute per client |
| `SUPABASE_URL` | For avatars | | Supabase project URL, e.g. `https://abcd.supabase.co`. Without it (or the key) avatar uploads are off |
| `SUPABASE_SERVICE_ROLE_KEY` | For avatars | | Service-role key, for signing uploads. Secret: server only |
| `SUPABASE_STORAGE_BUCKET` | No | `avatars` | Public bucket that holds avatars |
| `INDEXER_ENABLED` | No | `false` | Run the chain indexer |
| `STELLAR_RPC_URL` | No | testnet RPC | Soroban RPC the indexer reads |
| `FACTORY_CONTRACT_ID` | For the indexer | | The susu-factory contract (C...) to follow. Testnet: `CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH` |
| `INDEXER_START_LEDGER` | No | ~1 day back | First ledger on a fresh database. Testnet: `6406012`, the factory's deploy ledger |
| `INDEXER_POLL_INTERVAL_MS` | No | `10000` | How often to poll for events |
| `INDEXER_BATCH_SIZE` | No | `200` | Events per RPC page (1–10000) |
| `RECONCILE_INTERVAL_MS` | No | `300000` | How often the check job re-reads circles from the chain |
| `RUN_MIGRATIONS` | No | `true` | Docker only: apply pending migrations when the container starts. Read by `docker-entrypoint.sh`, not by the app |
