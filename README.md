# Susu

Trustless rotating savings circles on Stellar — a Soroban smart contract replaces
the trusted organizer, enforcing contributions and payouts on-chain.

Built for **Stellar Hacks: Full Orbit** (DoraHacks).

## The problem

Informal rotating savings groups are used by millions of people worldwide —
known as Ajo or Esusu in Nigeria, Susu in the Caribbean, Tanda in Mexico, Hui in
China, Chit Funds in India. A group of people each contribute a fixed amount
every cycle, and one member collects the full pot each round until everyone
has had a turn.

These groups run entirely on trust. If the organizer disappears with the pot,
or a member stops paying partway through, there's no enforcement mechanism —
only social pressure. That risk is the main reason these systems stay small
and local instead of scaling.

## What Susu does

Susu moves the entire rotation onto a Soroban smart contract, which acts as
the organizer instead of a person:

- It knows exactly who's in the group, how much each cycle's contribution is,
  and whose turn it is to receive the pot.
- It only releases a cycle's pot once every member has paid in for that cycle.
- Each member locks a stake (deposit) when they join. If they miss a
  contribution, the contract slashes their stake as a penalty and the cycle
  still moves forward — no one has to chase anyone down.
- Everything is verifiable on-chain: there's no way for an organizer to
  secretly skim money, because there is no organizer with custody of funds.

**A concrete walkthrough:** five friends want to save together, 50 XLM each,
every two weeks. One of them creates the group (contribution amount, cycle
length, group size). Everyone joins and locks a small stake. Once all five
have paid into cycle 1, the contract automatically releases the full 250 XLM
pot to the first person in the rotation. Cycle 2 repeats the same process for
the second person, and so on until everyone has been paid exactly once. If
someone misses a payment, their stake is slashed and the rotation continues
regardless.

From the user's side, this looks like one simple screen: a circle of member
avatars, the current recipient highlighted, a countdown to the next payout,
and a "Contribute" button. All the enforcement happens invisibly in the
contract underneath.

## Why "Susu"

"Susu" isn't an invented brand name — it's one of the real historical names
for this exact savings system, practiced for centuries and still used today
across West Africa, the Caribbean, and beyond (also known as Ajo, Esusu,
Tanda, Hui, or Chit Funds depending on the region). This project gives that
existing, proven, global system a trustless settlement layer — it isn't
inventing a new financial product.

## Architecture

Three layers, each with one job:

1. **Soroban smart contract** (`contracts/susu-contract`) — the trust layer.
   Holds the member list, contribution state, and rotation order; releases
   payouts and slashes stakes. This is the only layer that touches money or
   makes an enforceable decision.
2. **Backend / indexer** (`backend`, NestJS + Supabase) — a read-only mirror
   of on-chain state into Postgres, so the frontend can show live updates
   (like "it's your turn now") without hammering the chain directly. It
   holds no funds and makes no decisions — writes to the contract always go
   directly from the frontend, signed by the user's wallet.
3. **Frontend** (`webapp`, Next.js) — what people actually see and click:
   connect a wallet, create or join a group, contribute, and watch the
   rotation move forward.

## Tech stack

- **Smart contract:** Soroban (Rust), deployed to Stellar
- **Backend:** NestJS, Supabase (Postgres + realtime)
- **Frontend:** Next.js, React
- **Wallet:** Freighter (passkey + sponsored transactions as a stretch
  onboarding path)
- **Oracle:** Reflector, for pegging contributions to a stable USD value
  instead of a fixed amount of volatile XLM

## How to run

> **Judges: start here.** This section covers each layer separately, since
> the backend and frontend both depend on a deployed contract and a
> provisioned Supabase project — see **Current status** below for exactly
> what's live versus what still needs to be deployed to fully exercise this
> end-to-end.

### 1. Smart contract

```bash
cd contracts/susu-contract
cargo test
```

Requires Rust (stable) with the `wasm32-unknown-unknown` target and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli/stellar-cli).
Deployment instructions and the resulting contract ID: see
[`contracts/susu-contract/README.md`](contracts/susu-contract/README.md).

### 2. Backend

```bash
cd backend
cp .env.example .env   # fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SOROBAN_RPC_URL, CONTRACT_ID
npm install
npm run start:dev
```

Required env vars (no secrets committed — see `backend/.env.example`):

| Variable | Description |
|---|---|
| `SUPABASE_URL` | Your Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Service-role key (indexer writes only) |
| `SOROBAN_RPC_URL` | Soroban RPC endpoint (e.g. testnet) |
| `CONTRACT_ID` | Deployed contract ID |
| `PORT` | Defaults to 3000 |

Apply the schema first: `backend/supabase/migrations/0001_init.sql`, via the
Supabase SQL editor or `supabase db push`. Full details:
`backend/README.md`.

### 3. Frontend

```bash
cd webapp
pnpm install
pnpm dev
```

Opens at `http://localhost:3000`.

## Contract IDs / transaction hashes

<!-- TODO: add testnet (or mainnet) contract ID after deployment -->
<!-- TODO: add a few representative transaction hashes (create_group, join_group, contribute, advance_cycle) once a live demo group has run at least one full cycle -->

- **Network:** _TBD_
- **Contract ID:** _TBD_
- **Example transactions:** _TBD_

## Current status

Written plainly so it's clear what's real versus what's left:

- **Smart contract — built and unit-tested, not yet deployed.** The
  `SusuContract` trait is fully implemented (`create_group`, `join_group`,
  `contribute`, `advance_cycle`, `leave_group`, plus read endpoints),
  including sign-up-order rotation, position-based stake locking, and
  default/penalty handling. 7/7 unit tests pass locally. It has **not** been
  deployed to testnet or mainnet yet.
- **Reflector oracle integration — not yet started.**
- **Backend — built and tested against mocks, not yet run against the real
  chain.** The NestJS indexer and read API compile, lint, and pass their
  test suite, but they've never been exercised against a live Supabase
  project or a deployed contract, because neither exists yet.
- **Frontend — visual scaffold only, no real logic wired in.** The UI (all
  routes, the rotation-wheel visual, activity feed, etc.) was generated and
  is in place, but it currently runs on mock data with no wallet connection
  or real contract/backend calls. Frontend integration is deliberately
  paused until the backend above is deployed and confirmed working.
- **Commit-reveal recipient selection, passkey/sponsored transactions, and
  the `/profile` reputation route** — planned (see the project spec) but
  not started.

## Team

- **Sterlingrichiez** — sole contributor
