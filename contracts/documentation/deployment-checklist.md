# Susu Deployment Checklist

The release gate for any Susu contract deployment. Complete it for testnet
first, then repeat the exact validated steps for mainnet.

## 1. Before deployment: code checks

Run from `contracts/`:

- [ ] `cargo fmt --all --check`
- [ ] `cargo clippy --workspace --all-targets -- -D warnings`
- [ ] `cargo build --workspace --release --target wasm32v1-none`
- [ ] `cargo test --workspace` (the factory tests deploy the real group wasm)
- [ ] The error-code and event-shape lock tests pass unchanged, or the PR
      explains the change and the backend indexer is updated with it
      (`susu-group/src/test/{errors,events}.rs`,
      `susu-factory/src/test/{errors,events}.rs`)
- [ ] CI is green on the commit being deployed (`.github/workflows/contracts.yml`)
- [ ] The commit is on `main`

## 2. Before deployment: setup

- [ ] `stellar --version` is 26.x or later, and the toolchain matches
      `rust-toolchain.toml` (Rust 1.95.0, `wasm32v1-none`)
- [ ] The deploying identity is named and recorded:
      `stellar keys public-key <identity>`
- [ ] The admin address is decided and written in the PR
- [ ] The identity is funded on the target network
- [ ] `stellar contract build` hashes are noted (group and factory)
- [ ] [environment-registry.toml](environment-registry.toml) has been read:
      redeploying the factory creates a **new** factory, it doesn't replace
      the old one

## 3. Deployment (testnet)

Follow [deployment-playbook.md](deployment-playbook.md), section 5.

- [ ] Group code uploaded, and the printed hash equals the build hash
- [ ] Factory deployed with `--admin` and `--group_wasm_hash` set to the
      uploaded hash
- [ ] Contract ID and deploy transaction hash saved
- [ ] Deploy ledger looked up

## 4. After deployment: verification

- [ ] `admin` returns the intended admin
- [ ] `group_wasm_hash` returns the uploaded group hash
- [ ] `is_paused` is `false`, `pending_admin` is `null`
- [ ] Smoke test: `create_group` from a throwaway account succeeds with one
      signature, and `is_group` returns `true` for the new circle
- [ ] For a release that changes behaviour, the affected scenarios are run on
      testnet and written up like
      [testnet-verification-report.md](testnet-verification-report.md)
- [ ] [environment-registry.toml](environment-registry.toml) updated
- [ ] "Deployed contracts" table in [../README.md](../README.md) updated
- [ ] Backend environment updated (`FACTORY_CONTRACT_ID`,
      `INDEXER_START_LEDGER`) and the indexer is seen registering the smoke
      test circle

## 5. Mainnet gate

Mainnet is allowed only after sections 1–4 are complete on testnet for the
same commit.

- [ ] The same wasm files that passed testnet (same hashes)
- [ ] Admin is a dedicated account, ideally multi-signature, separate from the
      deploying identity (see
      [operations-runbook.md](operations-runbook.md), admin rotation)
- [ ] Pause procedure documented and the person who can pause is named
- [ ] The token(s) circles will use are decided (real USDC / XLM contract IDs)
- [ ] The known early-recipient risk (see
      [testnet-verification-report.md](testnet-verification-report.md)) is
      accepted or addressed
- [ ] Registry entry for mainnet reviewed before and after

```bash
stellar contract upload --wasm target/wasm32v1-none/release/susu_group.wasm \
  --source susu-mainnet --network mainnet
stellar contract deploy --wasm target/wasm32v1-none/release/susu_factory.wasm \
  --source susu-mainnet --network mainnet --alias susu-factory-mainnet \
  -- --admin <mainnet-admin> --group_wasm_hash <group-hash>
```

> Mainnet deployments can't be undone, and running circles can't be
> upgraded or stopped by anyone.

## 6. What reviewers check

- [ ] The PR states the network, identity, admin, contract ID and hashes
- [ ] The verification output is attached or summarized
- [ ] The registry and README match the PR
- [ ] Nothing in the PR contains a secret key
