# susu-contract

The Soroban smart contract that enforces Susu's rotating savings circle — see
the root [`README.md`](../../README.md) and [`docs/SUSU_PROJECT_SPEC.md`](../../docs/SUSU_PROJECT_SPEC.md)
for the full design.

## Interface

Every entry point is defined first as the `SusuContract` trait in
[`src/lib.rs`](src/lib.rs); the frontend and backend should generate their
client calls from that trait rather than hand-coding calls against the
implementation.

| Function | Caller | Purpose |
|---|---|---|
| `create_group` | Creator | Set contribution amount, cycle length, member cap |
| `join_group` | Member | Lock a stake and join the rotation (sign-up order = payout order) |
| `contribute` | Member | Pay the current cycle's contribution |
| `advance_cycle` | Anyone (permissionless keeper) | Release the pot once everyone's paid, or once the deadline passes (slashing anyone who defaulted) |
| `leave_group` | Member (pre-active only) | Refund stake, remove from the rotation |
| `get_group` / `get_membership` | Read-only | Frontend/indexer reads |

The contract publishes an event for every state change (`group.created`,
`group.joined`, `group.contrib`, `group.payout`, `group.penalty`,
`group.left`) — this is what the backend's indexer subscribes to.

## Build & test

Requires [rustup](https://rustup.rs) and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli/stellar-cli). The
Rust version, `rustfmt`/`clippy` and the `wasm32v1-none` target are pinned in
[`../rust-toolchain.toml`](../rust-toolchain.toml), and rustup installs them
the first time you run cargo in `contracts/`. Run commands from the
`contracts/` workspace root:

```bash
cd contracts
cargo test --workspace
cargo clippy --workspace --all-targets -- -D warnings
cargo fmt --all --check
```

7 unit tests cover group creation/joining, the full rotation with
sign-up-order payouts and position-based stake re-locking, default/penalty
handling, and the leave-group refund path.

## Build the wasm

```bash
cd contracts
stellar contract build
```

Produces `contracts/target/wasm32v1-none/release/susu_contract.wasm`.

## Deploy to testnet

```bash
stellar keys generate deployer --network testnet --fund

stellar contract deploy \
  --wasm target/wasm32v1-none/release/susu_contract.wasm \
  --source deployer \
  --network testnet
```

This prints the deployed **contract ID** — record it in the root README's
"Contract IDs / transaction hashes" section and in `backend/.env` as
`CONTRACT_ID`.

The contract takes a Stellar asset address as `contribution_asset` at
`create_group` time (native XLM or an existing testnet stablecoin) — no
custom token deployment is needed.
