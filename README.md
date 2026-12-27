# Susu

<img src="webapp/public/icon.svg" alt="Susu logo" width="64" height="64" />

[![Contracts](https://github.com/greywave-lab/susu/actions/workflows/contracts.yml/badge.svg)](https://github.com/greywave-lab/susu/actions/workflows/contracts.yml)
[![Backend](https://github.com/greywave-lab/susu/actions/workflows/backend.yml/badge.svg)](https://github.com/greywave-lab/susu/actions/workflows/backend.yml)
[![Webapp](https://github.com/greywave-lab/susu/actions/workflows/webapp.yml/badge.svg)](https://github.com/greywave-lab/susu/actions/workflows/webapp.yml)

Trustless rotating savings circles on Stellar. A Soroban smart contract replaces
the trusted organizer, enforcing contributions and payouts on-chain.

Built for **Stellar Hacks: Full Orbit** (DoraHacks).

**Live app:** [susu-cycle.vercel.app](https://susu-cycle.vercel.app/)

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

| Path                                      | What it is                                                            | Docs                                                     |
| ----------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------- |
| [`contracts/`](contracts)                 | Soroban (Rust) contracts: a factory and one group contract per circle | [`contracts/README.md`](contracts/README.md)             |
| [`backend/`](backend)                     | NestJS indexer and read API that mirrors on-chain state               | [`backend/README.md`](backend/README.md)                 |
| [`webapp/`](webapp)                       | Next.js frontend                                                      | [`webapp/README.md`](webapp/README.md)                   |
| [`docs/`](docs)                           | Original project spec and the first demo video                        | [`docs/SUSU_PROJECT_SPEC.md`](docs/SUSU_PROJECT_SPEC.md) |
| [`.github/workflows/`](.github/workflows) | CI: one workflow per app                                              | see **CI** below                                         |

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

Deployed to **Stellar testnet** on 2026-12-23 (ledger 6406012).

| What              | Value                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Factory contract  | [`CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`](https://stellar.expert/explorer/testnet/contract/CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH)                                                  |
| Group code (hash) | `7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80`                                                                                                                                                       |
| Factory deploy tx | [`9d0c8c6a…19dd`](https://stellar.expert/explorer/testnet/tx/9d0c8c6acd90fbf0c4c69ac3e5a132fb47c9ddf5446c8d24551363ad194319dd)                                                                                           |
| Group code upload | [`f748a72c…82cf`](https://stellar.expert/explorer/testnet/tx/f748a72cd6509f08355524bbac8d7ddd401ab8af9deec1daa43f970766af82cf)                                                                                           |
| Example circle    | [`CDBQFS76SVLV6WLTQ55NFZ75OXQGXHJDDR6V2WJNRBEQNOM3Y7EINC2S`](https://stellar.expert/explorer/testnet/contract/CDBQFS76SVLV6WLTQ55NFZ75OXQGXHJDDR6V2WJNRBEQNOM3Y7EINC2S): an invite-only circle run end to end on testnet |

How it was deployed and verified: [`contracts/documentation/`](contracts/documentation).

## Current status

- **Contracts:** the factory and group contracts are implemented and tested,
  including first contribution due dates and invite-only circles, and are
  deployed to testnet and verified end to end there (see above).
- **Backend:** deployed on Render, with Postgres and avatar storage
  provisioned on Supabase. Wallet sign-in is live.
- **Webapp:** wallet connection is live (Stellar Wallets Kit), and the UI
  reads circles, members, and activity from the deployed backend. Creating a
  circle, joining, and contributing are signed by the connected wallet and
  sent straight to the deployed contracts — nothing in that flow is mocked.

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
