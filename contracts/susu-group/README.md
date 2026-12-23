# susu-group

One Susu savings circle. The factory deploys one instance per circle. It holds
the circle's money: members' stakes and each cycle's contributions.

## Interface

Defined in [`src/interface.rs`](src/interface.rs) as the `SusuGroupInterface`
trait.

| Function | Who can call | What it does |
|---|---|---|
| `__constructor(factory, initiator, config)` | The factory, at deployment | Validates the config, stores the circle, and enrolls the initiator as the first member (locking their stake). The factory and the initiator must both authorize it |
| `join(member)` | Anyone (on an invite-only circle, only invited addresses), while forming | Joins and locks a stake of one contribution. Starts the circle when it's full |
| `leave(member)` | A member, while forming | Leaves and gets the stake back |
| `start()` | The initiator while forming; anyone, without signing, once `first_due` has passed | Starts with the members it has (at least 2) |
| `invite(members)` | The initiator, while forming, invite-only circles | Invites up to 20 addresses per call. Already-invited addresses are skipped |
| `revoke_invite(member)` | The initiator, while forming, invite-only circles | Withdraws an invite. Someone who already joined stays a member |
| `contribute(member)` | A member, while active | Pays the current cycle |
| `advance()` | Anyone, while active | Settles the cycle once everyone has paid or the deadline passed, then starts the next or completes the circle |
| `config`, `state`, `factory`, `initiator`, `members`, `member`, `cycle`, `has_contributed`, `is_invited` | Anyone | Reads |

## Rules

- **Rotation order** is sign-up order. The initiator receives the first pot.
- **Number of cycles** equals the number of members when the circle starts.
  A circle started early with fewer than `max_members` runs fewer cycles.
- **Stake**: every member locks one contribution when they join.
- **First due date** (`config.first_due`, optional): cycle 1's contributions
  are due on that date if the circle starts before it (by filling up or by the
  initiator starting it). If it starts after the date, cycle 1 lasts one
  `cycle_duration` from the start. From the date on, anyone may start a circle
  that has at least 2 members, so it can't stay stuck forming. Later cycles
  last one `cycle_duration` from when the previous cycle settles. It must be
  in the future and at most 365 days ahead when the circle is created.
- **Invite-only** (`config.invite_only`): only addresses the initiator invited
  can join. Membership and amounts are still public on-chain: invite-only
  controls who can join, not who can see the circle.
- **Missed payment**: when a cycle is settled, anyone who didn't pay has their
  stake used to cover the gap, so the recipient still gets the full pot. If the
  stake is already used up, the pot is smaller by that amount. Every miss
  increases the member's `missed_count` and publishes `stake_slashed`, with
  `amount` 0 when there was no stake left.
- **Completion**: after every member has received one pot, remaining stakes are
  refunded.

## Roles

Defined in [`src/access.rs`](src/access.rs):

| Role | Held by | Can |
|---|---|---|
| `Factory` | The factory that deployed the circle | Must authorize the deployment, so a circle can't claim a factory that didn't create it. No powers afterwards |
| `Initiator` | Whoever created the circle | Start it early, and invite or uninvite members of an invite-only circle |
| `Member` | Everyone who joined | Contribute, and leave before the start |

`advance` needs no role, so a keeper bot or any member can settle a ready cycle.
Neither does `start` once the first due date has passed.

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
| 10 | `NotInvited` | Joining an invite-only circle without an invite |
| 11 | `NotInviteOnly` | Inviting or revoking on an open circle |
| 12 | `TooManyInvites` | More than 20 addresses in one `invite` call |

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
| `member_invited` | `member` | (empty) |
| `invite_revoked` | `member` | (empty) |

## Code layout

`contract.rs` only routes each entry point to the module that owns it:

- `membership.rs`: `join`, `leave`, `start`, `invite`, `revoke_invite`, and
  enrolling the initiator
- `rotation.rs`: starting the rotation, `contribute`, `advance`, slashing and
  completion
- `token.rs`: moving the circle's token in and out of the contract

Storage goes only through `storage.rs`, authorization through `access.rs`,
and events through `events.rs`.

## Storage

Defined in [`src/storage.rs`](src/storage.rs) as `DataKey`:

- **Instance:** `Factory`, `Initiator`, `Config`, `State`, `Members` (the
  member list, at most 12 entries)
- **Persistent:** `Member(address)`, `Cycle(number)`,
  `Contribution(cycle, address)`, `Invited(address)`

## Test

```bash
cd contracts
cargo test -p susu-group
```
