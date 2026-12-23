# Susu contracts

The Soroban smart contracts behind Susu, as one Cargo workspace. The contracts
are the single source of truth: they hold the money and enforce every rule.
The backend only mirrors their state.

## Crates

| Crate | Kind | Job |
|---|---|---|
| [`susu-factory`](susu-factory) | Contract | Deploys one `susu-group` contract per savings circle and keeps a registry of them. Never holds members' money. |
| [`susu-group`](susu-group) | Contract | One savings circle: members, stakes, contributions, the payout rotation and slashing. |
| [`susu-types`](susu-types) | Library | The types and constants both contracts share (`GroupConfig` with its optional first due date and invite-only flag, config limits, storage TTLs). |

## How they fit together

```
initiator ──create_group(config)──▶ susu-factory ──deploys──▶ susu-group (one per circle)
                                        │                         ▲
                                        └── registry: circle ─────┘
members ──join / contribute──────────────────────────────────────▶ susu-group
anyone  ──advance (settle a cycle)───────────────────────────────▶ susu-group
```

1. The admin uploads the `susu-group` code once and deploys the factory with
   that code's hash.
2. An initiator calls `create_group` on the factory. The factory deploys a new
   `susu-group` contract, and the initiator joins it as the first member.
3. Members join and lock a stake. The circle starts when it's full, or earlier
   if the initiator starts it.
4. Each cycle, members contribute. Anyone can call `advance` once everyone has
   paid or the deadline has passed: it slashes the stake of anyone who missed,
   pays the full pot to that cycle's recipient, and starts the next cycle.
5. After the last cycle, remaining stakes are refunded and the circle completes.

Group contracts can't be upgraded, by the admin or anyone else. The admin can
only change which code *new* circles use, so the rules of a running circle
never change.

## Code layout

Both contracts follow the same layout, one concern per module:

| Module | Contents |
|---|---|
| `interface.rs` | The public interface as a trait: the single source of truth for what the contract does |
| `contract.rs` | The contract struct, its constructor, and the trait implementation (thin: it delegates) |
| `errors.rs` | The error enum. Codes are stable and locked by a test |
| `types.rs` | Data types the contract returns |
| `storage.rs` | The `DataKey` enum and typed accessors, including TTL extension |
| `events.rs` | Every event, as `#[contractevent]` structs. Shapes are locked by tests |
| `access.rs` | The `Role` enum and authorization checks |
| `test/` | Tests, split by concern, with shared fixtures |

## Build and test

Requires [rustup](https://rustup.rs) and, for deploying, the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli/stellar-cli). The
Rust version, `rustfmt`, `clippy` and the `wasm32v1-none` target are pinned in
[`rust-toolchain.toml`](rust-toolchain.toml), and rustup installs them the
first time you run cargo here.

```bash
cd contracts
cargo build --workspace --release --target wasm32v1-none   # build the wasm first (factory tests deploy it)
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo fmt --all --check
```

The wasm files are written to `contracts/target/wasm32v1-none/release/`.
`stellar contract build` produces the same files.

## Test-driven workflow

Behaviour is specified as tests before it is implemented. Tests for behaviour
that isn't built yet are marked `#[ignore = "implemented in <branch>"]`, so CI
stays green while the spec is visible:

```bash
cargo test --workspace -- --ignored   # run only the not-yet-implemented specs
```

The branch that implements a feature removes its `#[ignore]` markers.

Current state:

- **Implemented:** both contracts. `susu-group`: joining, leaving, starting,
  contributions, settling cycles, slashing and completion. `susu-factory`:
  deploying circles, the registry, and the admin actions. A factory test runs a
  full rotation through a circle the factory deployed.
- **Specified, not implemented:** nothing. No tests are ignored.

## Deploying

Deployment scripts and the testnet contract IDs arrive in
`chore/contracts-testnet-deploy`.
