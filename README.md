# Susu

[![Contracts](https://github.com/greywave-lab/susu/actions/workflows/contracts.yml/badge.svg)](https://github.com/greywave-lab/susu/actions/workflows/contracts.yml)
[![Backend](https://github.com/greywave-lab/susu/actions/workflows/backend.yml/badge.svg)](https://github.com/greywave-lab/susu/actions/workflows/backend.yml)
[![Webapp](https://github.com/greywave-lab/susu/actions/workflows/webapp.yml/badge.svg)](https://github.com/greywave-lab/susu/actions/workflows/webapp.yml)

Trustless rotating savings circles on Stellar. A Soroban smart contract replaces
the trusted organizer, enforcing contributions and payouts on-chain.

Built for **Stellar Hacks: Full Orbit** (DoraHacks).

## The idea in 30 seconds

Rotating savings groups (Ajo or Esusu in Nigeria, Susu in the Caribbean, Tanda in
Mexico, Hui in China, Chit Funds in India) are used by millions of people. Each
member pays a fixed amount every cycle, and one member takes the whole pot each
round until everyone has had a turn. They run on trust: if the organizer
disappears or a member stops paying, nothing enforces the rules.

Susu puts the rotation in a smart contract. Members lock a stake when they join,
the contract releases each pot only according to the rules, and a missed payment
costs the defaulter their stake instead of costing the group. Every action is
verifiable on-chain.

## Repository layout

| Path | What it is | Docs |
|---|---|---|
| [`contracts/`](contracts) | Soroban (Rust) contracts: a factory and one group contract per circle | [`contracts/README.md`](contracts/README.md) |
| [`backend/`](backend) | NestJS indexer and read API that mirrors on-chain state | [`backend/README.md`](backend/README.md) |
| [`webapp/`](webapp) | Next.js frontend | [`webapp/README.md`](webapp/README.md) |
| [`docs/`](docs) | Original project spec and the first demo video | [`docs/SUSU_PROJECT_SPEC.md`](docs/SUSU_PROJECT_SPEC.md) |
| [`.github/workflows/`](.github/workflows) | CI: one workflow per app | see **CI** below |

## Quick start

Each app's README has the full setup. The short version:

```bash
# Contracts: rustup installs the pinned toolchain on first run
cd contracts && cargo test --workspace

# Backend: needs Node 22 (see .nvmrc) and the env vars in backend/.env.example
cd backend && npm ci && npm run start:dev

# Webapp: needs Node 22 and pnpm (version pinned in webapp/package.json)
cd webapp && pnpm install && pnpm dev
```

## Contract IDs / transaction hashes

<!-- TODO: fill in after chore/contracts-testnet-deploy -->

- **Network:** _TBD_
- **Factory contract ID:** _TBD_
- **Example transactions:** _TBD_

## Current status

- **Contracts:** the factory and group contracts have their full interface,
  errors, events, storage and access control in place, with passing tests. The
  membership, rotation and `create_group` behaviour is specified as tests and is
  being implemented next. Not deployed yet.
- **Backend:** the indexer and read API compile and pass their tests against
  mocks, but haven't run against a live chain or database yet. Moving to Prisma
  migrations on Supabase Postgres, wallet sign-in, and Docker on Render.
- **Webapp:** the UI scaffold runs on sample data, with no wallet or backend
  connected yet. A mobile-first bottom navigation is in progress.

## CI

GitHub Actions runs one workflow per app, and only when that app's folder (or
its workflow file) changes:

- **Contracts:** `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`,
  and a release wasm build.
- **Backend:** oxlint, Prettier check, unit tests, e2e tests, build.
- **Webapp:** TypeScript typecheck, tests (once a test runner is added), build.

Because of the path filters, don't mark these as required checks in branch
protection, or PRs that don't touch an app will wait on a check that never runs.

## Working on this repo

- Branch from `main`, one branch per item in the build plan, and open a PR
  using the template.
- Write tests first. A PR is merged when CI is green and the other teammate
  has reviewed it.
- Shared editor and formatting settings live at the root: `.editorconfig`,
  `.prettierrc` and `.nvmrc`. The Rust toolchain is pinned in
  `contracts/rust-toolchain.toml`.
- Never commit secrets. Every app ships an `.env.example` with placeholder
  values only.

## Team

<!-- TODO: list all team members -->

- **Sterlingrichiez**
- **Oluwaseyi89**
