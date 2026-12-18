# susu-factory

Deploys one `susu-group` contract per savings circle and keeps a registry of
them. The factory never holds members' money.

## Interface

Defined in [`src/interface.rs`](src/interface.rs) as the
`SusuFactoryInterface` trait.

| Function | Who can call | What it does |
|---|---|---|
| `__constructor(admin, group_wasm_hash)` | Deployer | Stores the admin and the hash of the uploaded group code |
| `create_group(initiator, config)` | Anyone (the initiator signs) | Deploys a circle, makes the initiator its first member, registers it, and returns its address |
| `set_group_wasm_hash(hash)` | Admin | Changes the code used for new circles. Existing circles are unaffected |
| `pause()` / `unpause()` | Admin | Stops or resumes creating circles. Existing circles keep running |
| `propose_admin(new_admin)` / `accept_admin()` | Admin, then the proposed admin | Two-step admin transfer, so a typo can't lock the factory |
| `admin`, `pending_admin`, `group_wasm_hash`, `is_paused` | Anyone | Reads |
| `is_group(group)`, `group(group)` | Anyone | Checks whether an address is a circle from this factory, and returns its record |
| `initiator_group_count(initiator)`, `initiator_groups(initiator, start, limit)` | Anyone | Lists an initiator's circles, oldest first, at most 50 per page |

## Roles

Defined in [`src/access.rs`](src/access.rs):

| Role | Can |
|---|---|
| `Admin` | Change the group code for new circles, pause and resume creation, propose a new admin. No power over existing circles or their funds |
| `PendingAdmin` | Accept the admin role |

## Errors

Defined in [`src/errors.rs`](src/errors.rs). The codes are stable:

| Code | Error | When |
|---|---|---|
| 1 | `Paused` | Creating a circle while paused, or pausing twice |
| 2 | `NotPaused` | Unpausing when not paused |
| 3 | `NoPendingAdmin` | Accepting with no transfer proposed |
| 4 | `GroupNotFound` | Reading a record for an address that isn't one of this factory's circles |
| 5 | `InvalidPageSize` | A page `limit` of 0 or above 50 |
| 6 | `InvalidConfig` | The circle's config breaks a limit in `susu-types` |

## Events

Defined in [`src/events.rs`](src/events.rs). The first topic is the event name,
followed by the fields listed as topics. The rest is the data, as a map keyed
by field name.

| Event | Topics | Data |
|---|---|---|
| `group_created` | `initiator`, `group` | `config` |
| `group_wasm_updated` | | `wasm_hash` |
| `pause_changed` | | `paused` |
| `admin_proposed` | `current_admin` | `new_admin` |
| `admin_transferred` | `previous_admin` | `new_admin` |

The backend indexer finds new circles through `group_created`, then follows
each circle's own events.

## Storage

Defined in [`src/storage.rs`](src/storage.rs) as `DataKey`:

- **Instance:** `Admin`, `PendingAdmin`, `GroupWasmHash`, `Paused`
- **Persistent:** `Group(address)` (a `GroupRecord`),
  `InitiatorGroupCount(initiator)`, `InitiatorGroup(initiator, index)`

There is no global circle counter. Every `create_group` would have to write
it, so circles being created at the same time would wait on each other.
Circles are identified by their contract address instead.

## Test

```bash
cd contracts
cargo build -p susu-group --release --target wasm32v1-none   # create_group tests deploy it
cargo test -p susu-factory                # passing tests
cargo test -p susu-factory -- --ignored   # the spec for feat/factory-contract
```
