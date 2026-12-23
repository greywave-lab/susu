# Operations Runbook

What the factory admin can do after deployment, and what nobody can do. All
commands use the testnet alias `susu-factory`
(`CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`) and the admin
identity `seyi`.

## What the admin controls, and what it doesn't

| The admin can                            | Nobody can                                                                    |
| ---------------------------------------- | ----------------------------------------------------------------------------- |
| Pause and resume **creating** circles    | Stop, pause or change a running circle                                        |
| Change the code used for **new** circles | Upgrade an existing circle's code                                             |
| Hand the admin role to another address   | Touch members' stakes or contributions                                        |
|                                          | Change a circle's token, amount, cycle, size, due date or invite-only setting |

Running circles keep the rules they were created with, whatever the admin
does. That is deliberate: members can rely on them.

## Pause and resume circle creation

Use when something is wrong with circle creation (for example a bad group
code hash) and new circles must stop while it's fixed. Existing circles keep
running.

```bash
stellar contract invoke --id susu-factory --source seyi --network testnet -- pause
stellar contract invoke --id susu-factory --source seyi --network testnet -- unpause
```

- Emits `pause_changed`.
- While paused, `create_group` fails with `Paused` (factory error 1).
- Pausing an already-paused factory fails with `Paused`; unpausing a running
  one fails with `NotPaused` (error 2).

## Change the code for new circles

Use to ship a fix or feature in `susu-group` without redeploying the factory,
**as long as `GroupConfig` and the constructor arguments are unchanged**.

```bash
cd contracts
stellar contract build
stellar contract upload --wasm target/wasm32v1-none/release/susu_group.wasm \
  --source seyi --network testnet                       # prints <new-hash>

stellar contract invoke --id susu-factory --source seyi --network testnet -- \
  set_group_wasm_hash --wasm_hash <new-hash>
```

- Emits `group_wasm_updated`.
- Circles created from now on use the new code. Existing circles keep theirs.
- Verify with the `group_wasm_hash` read and a smoke-test `create_group`.
- Update the group entry in
  [environment-registry.toml](environment-registry.toml).

If `GroupConfig` changes shape, the factory itself must change: deploy a new
factory (see [deployment-playbook.md](deployment-playbook.md), section 9) and
point the backend at it.

## Rotate the admin (two steps)

The new admin must accept, so the role can't be handed to an address nobody
controls.

```bash
# 1. Current admin proposes
stellar contract invoke --id susu-factory --source seyi --network testnet -- \
  propose_admin --new_admin <G...new-admin>

# 2. New admin accepts, signing with their own key
stellar contract invoke --id susu-factory --source <new-admin-identity> --network testnet -- \
  accept_admin

# Check
stellar contract invoke --id susu-factory --source seyi --network testnet --send=no -- admin
```

- Emits `admin_proposed`, then `admin_transferred`.
- A new proposal replaces an earlier one. `pending_admin` shows the current
  proposal.
- `accept_admin` with no proposal fails with `NoPendingAdmin` (error 3).

## Incident response order

1. Pause circle creation if new circles are affected.
2. Read the factory state and compare it with
   [environment-registry.toml](environment-registry.toml).
3. Check the backend indexer logs and `/health`.
4. If it's a code bug in `susu-group`, upload fixed code and switch new
   circles to it, then unpause.
5. Running circles can't be patched. If one is affected, tell its members
   what happens and when; settling (`advance`) and completion keep working
   for anyone to call.

## Monitoring

Watch for:

- the factory events `group_created`, `group_wasm_updated`, `pause_changed`,
  `admin_proposed` and `admin_transferred` (the backend indexer stores every
  event in `chain_events`),
- the backend `/health` endpoint and indexer logs,
- `admin` and `group_wasm_hash` reads matching the registry.
