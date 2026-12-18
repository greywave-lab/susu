# susu-group

One Susu savings circle. The factory deploys one instance per circle. It holds
the circle's money: members' stakes and each cycle's contributions.

## Interface

Defined in [`src/interface.rs`](src/interface.rs) as the `SusuGroupInterface`
trait.

| Function | Who can call | What it does |
|---|---|---|
| `__constructor(factory, initiator, config)` | The factory, at deployment | Validates the config and stores the circle. The initiator joins as the first member (from `feat/group-contract-core`) |
| `join(member)` | Anyone, while forming | Joins and locks a stake of one contribution. Starts the circle when it's full |
| `leave(member)` | A member, while forming | Leaves and gets the stake back |
| `start()` | The initiator, while forming | Starts early, with at least 2 members |
| `contribute(member)` | A member, while active | Pays the current cycle |
| `advance()` | Anyone, while active | Settles the cycle once everyone has paid or the deadline passed, then starts the next or completes the circle |
| `config`, `state`, `factory`, `initiator`, `members`, `member`, `cycle`, `has_contributed` | Anyone | Reads |

## Rules

- **Rotation order** is sign-up order. The initiator receives the first pot.
- **Stake**: every member locks one contribution when they join.
- **Missed payment**: when a cycle is settled, anyone who didn't pay has their
  stake used to cover the gap, so the recipient still gets the full pot. If the
  stake is already used up, the pot is smaller by that amount.
- **Completion**: after every member has received one pot, remaining stakes are
  refunded.

## Roles

Defined in [`src/access.rs`](src/access.rs):

| Role | Held by | Can |
|---|---|---|
| `Factory` | The factory that deployed the circle | Nothing after deployment. Recorded so anyone can verify where the circle came from |
| `Initiator` | Whoever created the circle | Start it early |
| `Member` | Everyone who joined | Contribute, and leave before the start |

`advance` needs no role, so a keeper bot or any member can settle a ready cycle.

## Errors

Defined in [`src/errors.rs`](src/errors.rs). The codes are stable:

| Code | Error | When |
|---|---|---|
| 1 | `InvalidConfig` | The config breaks a limit in `susu-types` |
| 2 | `NotForming` | Joining, leaving or starting after the start |
| 3 | `AlreadyMember` | Joining twice |
| 4 | `NotMember` | A member-only action by a non-member |
| 5 | `NotEnoughMembers` | Starting with fewer than 2 members |
| 6 | `NotActive` | Contributing or settling while forming or after completion |
| 7 | `AlreadyContributed` | Paying twice in one cycle |
| 8 | `CycleNotReady` | Settling before everyone paid and before the deadline |
| 9 | `CycleNotFound` | Reading a cycle that hasn't started |

## Events

Defined in [`src/events.rs`](src/events.rs). The first topic is the event name,
followed by the fields listed as topics. The rest is the data, as a map keyed
by field name.

| Event | Topics | Data |
|---|---|---|
| `member_joined` | `member` | `position`, `stake` |
| `member_left` | `member` | `refund` |
| `group_started` | | `member_count`, `started_at` |
| `cycle_started` | `cycle` | `recipient`, `deadline` |
| `contribution_made` | `member` | `cycle`, `amount` |
| `stake_slashed` | `member` | `cycle`, `amount` |
| `payout_released` | `recipient` | `cycle`, `amount` |
| `group_completed` | | `completed_at` |

## Storage

Defined in [`src/storage.rs`](src/storage.rs) as `DataKey`:

- **Instance:** `Factory`, `Initiator`, `Config`, `State`, `Members` (the
  member list, at most 12 entries)
- **Persistent:** `Member(address)`, `Cycle(number)`,
  `Contribution(cycle, address)`

## Test

```bash
cd contracts
cargo test -p susu-group               # passing tests
cargo test -p susu-group -- --ignored  # the spec for feat/group-contract-core
```
