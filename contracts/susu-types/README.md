# susu-types

A plain library crate (not a contract) with what `susu-factory` and
`susu-group` share. Keeping it separate means neither contract depends on the
other's internals.

## Contents

- **`GroupConfig`**: a circle's rules: `token`, `contribution_amount`,
  `cycle_duration` (seconds) and `max_members`. The factory passes it to each
  new group contract's constructor.
- **`GroupConfig::is_valid`** and the limits it checks:

  | Constant | Value | Why |
  |---|---|---|
  | `MIN_MEMBERS` | 2 | A circle needs at least two people |
  | `MAX_MEMBERS` | 12 | Settling a cycle loops over members, so this bounds its cost |
  | `MIN_CYCLE_DURATION` | 60 s | Short enough to demo a full rotation live |
  | `MAX_CYCLE_DURATION` | 365 days | Rules out mistyped durations |

  Both contracts check configs: the factory returns its own `InvalidConfig`
  error, and the group constructor checks again because anyone can deploy the
  group code directly.
- **`ttl`**: storage time-to-live settings used by both contracts.

## Test

```bash
cd contracts
cargo test -p susu-types
```
