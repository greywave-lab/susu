# Susu Soroban Deployment Playbook

The repeatable process for deploying the Susu contracts, written from the
testnet deployment of 2026-12-23. Every command here is the one that was run,
with the real values, so a new contributor can repeat it exactly.

The goals are:

- a deterministic testnet deployment anyone on the team can repeat,
- an auditable record in [environment-registry.toml](environment-registry.toml),
- a gated mainnet promotion that reuses the validated artifacts, and
- a clear recovery path (pause, new group code, admin rotation).

## 1. What gets deployed

Susu has two contracts, deployed differently:

| Contract       | How                                                                              | Count                  |
| -------------- | -------------------------------------------------------------------------------- | ---------------------- |
| `susu-group`   | Its code is **uploaded** (`stellar contract upload`). Nobody deploys it by hand. | One code upload        |
| `susu-factory` | **Deployed** with the admin and the group code's hash as constructor arguments.  | One per network        |
| circles        | The factory deploys one `susu-group` instance per `create_group` call.           | One per savings circle |

So the order is always: upload group code, then deploy the factory with that
hash. The factory never checks that the hash exists when it is deployed; a
wrong hash only fails at the first `create_group`. Step 5 catches it.

## 2. Targets

### Testnet

- Default target. Every release is deployed and verified here first.
- Current deployment: factory `CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`.

### Mainnet

- Gated: needs the full [deployment-checklist.md](deployment-checklist.md),
  including its mainnet section, and must reuse the exact wasm files that
  passed on testnet.
- Not deployed yet.

## 3. Operator setup

```bash
export SUSU_NETWORK=testnet
export SUSU_IDENTITY=seyi                      # the CLI identity that signs
export SUSU_ADMIN=$(stellar keys public-key "$SUSU_IDENTITY")
```

The `testnet` network is built into the Stellar CLI
(RPC `https://soroban-testnet.stellar.org`, passphrase
`Test SDF Network ; September 2015`). Check the identity and fund it on
testnet if needed:

```bash
stellar keys public-key "$SUSU_IDENTITY"      # GA5TBSBG...7LLY for the current deployment
stellar keys fund "$SUSU_IDENTITY" --network testnet
```

Use one identity per network, and record it in the registry. On testnet a
single operator key is acceptable; on mainnet, see section 9.

## 4. Build

```bash
cd contracts
stellar contract build
```

Record the two hashes it prints. For the current deployment:

```text
susu_group.wasm    21898 bytes  7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80
susu_factory.wasm  11827 bytes  53b4bb861e3e1e1500855bfe93ffce2e63324849724c018074ce0961aefafe06
```

## 5. Deploy (testnet)

### 5.1 Upload the group code

```bash
stellar contract upload \
  --wasm target/wasm32v1-none/release/susu_group.wasm \
  --source "$SUSU_IDENTITY" \
  --network "$SUSU_NETWORK"
```

It prints the wasm hash. It must equal the group hash from step 4
(`7f25bbcc…ae80`). Uploading the same code again is a no-op that returns the
same hash.

### 5.2 Deploy the factory

```bash
stellar contract deploy \
  --wasm target/wasm32v1-none/release/susu_factory.wasm \
  --source "$SUSU_IDENTITY" \
  --network "$SUSU_NETWORK" \
  --alias susu-factory \
  -- \
  --admin "$SUSU_ADMIN" \
  --group_wasm_hash 7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80
```

It uploads the factory code, deploys it, runs the constructor once, and prints
the contract ID (`CB6LZ…X3BH` for the current deployment). The alias lets
later commands use `--id susu-factory`.

### 5.3 Find the deploy ledger

The backend indexer starts reading at the ledger the factory was deployed in:

```bash
curl -s https://horizon-testnet.stellar.org/transactions/<deploy-tx-hash> | jq .ledger
```

For the current deployment: transaction
`9d0c8c6acd90fbf0c4c69ac3e5a132fb47c9ddf5446c8d24551363ad194319dd`, ledger
**6406012**.

## 6. Verify

Read-only calls (`--send=no` simulates without submitting):

```bash
for fn in admin group_wasm_hash is_paused pending_admin; do
  stellar contract invoke --id susu-factory --source "$SUSU_IDENTITY" \
    --network "$SUSU_NETWORK" --send=no -- "$fn"
done
```

Expected:

```text
admin:           "GA5TBSBGERHVMEFBJGEM3KYMRLWO73Y2QRAV6P66GPEBOJ5ZMJUT7LLY"
group_wasm_hash: "7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80"
is_paused:       false
pending_admin:   null
```

### Smoke test: create a circle

Use a throwaway account, not the admin:

```bash
stellar keys generate susu-qa-alice --network testnet --fund
XLM=$(stellar contract id asset --asset native --network testnet)   # CDLZFC3S...CYSC
ALICE=$(stellar keys public-key susu-qa-alice)

stellar contract invoke --id susu-factory --source susu-qa-alice --network testnet -- \
  create_group \
  --initiator "$ALICE" \
  --config "{\"token\":\"$XLM\",\"contribution_amount\":\"10000000\",\"cycle_duration\":60,\"max_members\":2,\"first_due\":null,\"invite_only\":false}"
```

This creates a 2-member circle of 1 XLM per 1-minute cycle and returns its
address. One signature from the initiator covers both the factory deploying
the circle and the initiator's stake. Then check it:

```bash
stellar contract invoke --id <circle> --source susu-qa-alice --network testnet --send=no -- state
stellar contract invoke --id susu-factory --source susu-qa-alice --network testnet --send=no -- is_group --group <circle>
```

The full scenario run for the current deployment is in
[testnet-verification-report.md](testnet-verification-report.md).

## 7. Record

1. Update [environment-registry.toml](environment-registry.toml): contract ID,
   wasm hashes, transaction hashes, ledgers, timestamps, admin, identity,
   toolchain versions.
2. Update the "Deployed contracts" table in [../README.md](../README.md).
3. Put the verification output in the PR.

## 8. Wire up the backend

The backend's indexer reads circles from the factory. On Render (service
`susu-backend`), set:

| Variable               | Testnet value                                              |
| ---------------------- | ---------------------------------------------------------- |
| `FACTORY_CONTRACT_ID`  | `CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH` |
| `INDEXER_START_LEDGER` | `6406012`                                                  |
| `STELLAR_RPC_URL`      | `https://soroban-testnet.stellar.org`                      |
| `INDEXER_ENABLED`      | `true`                                                     |

Then redeploy. The indexer registers every circle from the factory's
`group_created` events from that ledger on. See the Indexer section of
[backend/README.md](../../backend/README.md).

## 9. Idempotency and re-runs

- **Re-running 5.1** with unchanged code returns the same hash and changes
  nothing.
- **Re-running 5.2 deploys a second, separate factory** with a new contract
  ID. It doesn't replace the first one. Only do it on purpose (for example
  after a breaking change to `GroupConfig`), then update the registry, the
  README and `FACTORY_CONTRACT_ID`, and point `INDEXER_START_LEDGER` at the
  new deploy ledger.
- Before deploying, read the registry: if the recorded factory's
  `group_wasm_hash` already equals the new group hash, there is nothing to
  deploy.

## 10. Key management

- **Testnet:** one operator identity (`seyi`) is acceptable. It is recorded in
  the registry.
- **Mainnet:** no single hot key. Use a separate admin account (ideally a
  multi-signature account) from the deploying identity, and hand the admin
  role to it with the two-step transfer in
  [operations-runbook.md](operations-runbook.md) right after deployment.

## 11. After deployment

Pausing, changing the code for new circles and rotating the admin are in
[operations-runbook.md](operations-runbook.md).
