# Soroban Contract Developer Guide

How to build, test and deploy the Susu Soroban contracts. Everything here runs
from `contracts/`, the Cargo workspace with two contracts and one shared
library:

| Crate          | Kind     | Deployed how                                           |
| -------------- | -------- | ------------------------------------------------------ |
| `susu-factory` | Contract | Deployed once per network                              |
| `susu-group`   | Contract | Code uploaded once; the factory deploys one per circle |
| `susu-types`   | Library  | Compiled into both (shared `GroupConfig` and limits)   |

## Prerequisites

| Tool        | Version       | Notes                                                            |
| ----------- | ------------- | ---------------------------------------------------------------- |
| Rust        | 1.95.0        | Pinned in `rust-toolchain.toml`; rustup installs it on first use |
| WASM target | wasm32v1-none | Pinned in `rust-toolchain.toml` with `rustfmt` and `clippy`      |
| Stellar CLI | 26.0.0        | Used for the testnet deployment; 26.x or later                   |
| soroban-sdk | 23.5.3        | Locked in `Cargo.lock`                                           |

```bash
# Rust (rustup reads rust-toolchain.toml and installs the rest)
curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh

# Stellar CLI
cargo install --locked stellar-cli
```

Verify:

```bash
cd contracts
rustc --version     # rustc 1.95.0
stellar --version   # stellar 26.0.0
```

## Build

```bash
cd contracts

# Release wasm for both contracts (also what the factory tests load)
stellar contract build
# or, equivalently
cargo build --workspace --release --target wasm32v1-none
```

Artifacts:

```text
target/wasm32v1-none/release/susu_group.wasm
target/wasm32v1-none/release/susu_factory.wasm
```

`stellar contract build` prints each file's hash. The group hash is the value
the factory is deployed with, so note it.

## Test

Build the wasm first: the factory tests deploy the real `susu_group.wasm`.

```bash
cargo test --workspace
```

Run one test, with output:

```bash
cargo test -p susu-group from_the_first_due_date_anyone_can_start -- --nocapture
```

Error codes and event shapes are part of the public interface (the backend
indexer and the webapp depend on them) and are locked by tests in
`susu-group/src/test/{errors,events}.rs` and
`susu-factory/src/test/{errors,events}.rs`.

## Quality checks

The same checks CI runs (`.github/workflows/contracts.yml`):

```bash
cargo fmt --all --check && \
cargo clippy --workspace --all-targets -- -D warnings && \
cargo build --workspace --release --target wasm32v1-none && \
cargo test --workspace
```

## Deployment

1. Complete [deployment-checklist.md](deployment-checklist.md).
2. Follow [deployment-playbook.md](deployment-playbook.md) step by step.
3. Record the result in [environment-registry.toml](environment-registry.toml).
4. Verify with the smoke test, and keep the evidence the way
   [testnet-verification-report.md](testnet-verification-report.md) does.

The current testnet deployment:

| What            | Value                                                              |
| --------------- | ------------------------------------------------------------------ |
| Factory         | `CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`         |
| Group wasm hash | `7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80` |
| Deploy ledger   | 6406012                                                            |

> Mainnet is gated: it repeats the validated testnet flow with a mainnet
> identity, after the checklist's mainnet section is signed off. Deployments
> can't be undone, and group contracts can't be upgraded.

## Troubleshooting

- **`target not found: wasm32v1-none`**: run any `cargo` command inside
  `contracts/` so rustup installs the pinned target, or
  `rustup target add wasm32v1-none`.
- **Factory tests fail to find `susu_group.wasm`**: build the release wasm
  first (see Build).
- **`stellar: command not found`**: install the Stellar CLI and make sure
  `~/.cargo/bin` is on `PATH`.
- **`Error(Contract, #6)` from `create_group`**: the factory's
  `InvalidConfig`; check the config limits in
  [init-guard-checklist.md](init-guard-checklist.md).
- **`Missing signing key for account G...`**: the call needs that account's
  signature (for example the initiator's, for `invite` or an early `start`).
