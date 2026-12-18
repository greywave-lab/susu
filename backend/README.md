# Susu backend

Indexer + read API for Susu (see [`docs/SUSU_PROJECT_SPEC.md`](../docs/SUSU_PROJECT_SPEC.md),
Section 4). Mirrors on-chain Soroban contract events into Supabase/Postgres
for fast reads and realtime push to the frontend. **Writes only from the
indexer**, using the Supabase service-role key — the frontend reads via the
Supabase client directly (and subscribes to Supabase Realtime for live
updates), never through this backend's REST endpoints for writes.

## What's here

- `src/supabase/` — global module exposing a `SupabaseClient` under the
  `SUPABASE_CLIENT` token (service-role key).
- `src/indexer/` — `IndexerService` polls Soroban RPC `getEvents` every 10s
  (`@nestjs/schedule`) for the contract's events and upserts rows into
  Supabase. Tracks progress in the `indexer_state` table so it resumes
  instead of rescanning from genesis.
- `src/groups/` — read-only REST endpoints: `GET /groups`, `GET /groups/:id`,
  `GET /groups/:id/activity`, `GET /members/:address`.
- `supabase/migrations/0001_init.sql` — the schema.

## How to run

1. **Create the Supabase project and apply the schema** (you handle
   deployment — see the project spec, Section 7):
   - Create a project at [supabase.com](https://supabase.com).
   - Apply `supabase/migrations/0001_init.sql` via the SQL editor, or with
     the Supabase CLI: `supabase db push` (after `supabase link`).
   - Copy the project URL and the **service_role** key from
     Settings → API.

2. **Deploy the Soroban contract to testnet** (see
   `contracts/susu-contract/README.md`) and note the contract ID.

3. **Configure env vars**:

   ```bash
   cp .env.example .env
   ```

   Fill in `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SOROBAN_RPC_URL`
   (testnet: `https://soroban-testnet.stellar.org`), and `CONTRACT_ID`.

4. **Install and run**:

   ```bash
   npm install
   npm run start:dev
   ```

   The server listens on `http://localhost:3000` (override with `PORT`).
   The indexer starts polling immediately; watch its logs for
   `Indexer poll failed` if events aren't showing up (usually a wrong
   `CONTRACT_ID` or RPC URL).

## Testing

```bash
npm test        # unit tests (Vitest)
npm run test:e2e
npm run lint
npm run build    # tsc / nest build — also a good compile sanity check
```

## Notes / known limitations (MVP scope)

- Soroban RPC event retention is limited (commonly ~7 days / the ledger
  retention window configured by the RPC provider) — this indexer is for
  live/ongoing indexing during the demo, not historical backfill from
  contract genesis.
- The indexer is a single scheduled task, not a queue — it assumes one
  running instance. Running two instances concurrently would double-process
  events (upserts are idempotent per the unique constraints in the schema,
  but `activity_feed` inserts and the ledger cursor advance are not
  safe across concurrent runners).
