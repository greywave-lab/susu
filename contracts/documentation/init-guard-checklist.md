# Init Guard Checklist

Neither Susu contract has an `initialize` function. Each sets itself up in a
Soroban **constructor** (`__constructor`), which the network runs exactly
once, in the same transaction that deploys the contract. That is the init
guard: there is no separate init step to forget, front-run or call twice.

## Why re-initialization is impossible

- The constructor isn't an exported function. Calling `__constructor` on a
  deployed contract fails; the host only runs it during deployment.
- Deployment and construction are atomic: if the constructor panics, the
  contract is not created at all.
- No function writes the factory's admin except the two-step transfer, and
  nothing rewrites a circle's factory, initiator or config after
  construction.

## Factory: `__constructor(admin, group_wasm_hash)`

What it does:

- Stores `admin`, `group_wasm_hash`, and `paused = false`.
- Extends the instance TTL.

What it does **not** check (operator responsibility):

- [ ] `admin` is the intended address. The constructor doesn't require its
      signature, so a typo makes an admin nobody controls. Check it with the
      `admin` read right after deploying.
- [ ] `group_wasm_hash` was uploaded to this network. It's only used at the
      first `create_group`. Check it with the `group_wasm_hash` read and a
      smoke-test `create_group`.

Testnet values: admin `GA5TBSBGERHVMEFBJGEM3KYMRLWO73Y2QRAV6P66GPEBOJ5ZMJUT7LLY`,
group wasm hash
`7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80`. Both
confirmed by reads after deployment.

## Group: `__constructor(factory, initiator, config)`

Run by the factory inside `create_group`. In order:

- [x] `config.is_valid(ledger time)`, else `InvalidConfig` (group error 1):
  - `max_members` 2–12
  - `cycle_duration` 60 seconds to 365 days
  - `contribution_amount` > 0
  - `first_due`, if set: after the current ledger time and at most 365 days
    ahead
  - `invite_only` can be either value
- [x] `factory.require_auth()`: only a factory can create a circle. The
      factory authorizes exactly this constructor call, nothing else.
- [x] `initiator.require_auth()`: the initiator signs, once, for the whole
      `create_group` transaction.
- [x] Stores factory, initiator, config, an empty member list and the
      `Forming` state.
- [x] Enrolls the initiator as member 0 and pulls their stake (one
      contribution) in the same transaction.

The factory checks the same config first (`InvalidConfig`, factory error 6)
and refuses while paused (`Paused`, factory error 1), so a bad config fails
before anything is deployed.

Confirmed on testnet: a `first_due` in the past was rejected with
`Error(Contract, #6)`, and one initiator signature covered the deployment and
the stake (see [testnet-verification-report.md](testnet-verification-report.md)).

## Fixed for a circle's life

Set by the constructor and never changeable, by the admin or anyone else:

| Setting               | Notes                                      |
| --------------------- | ------------------------------------------ |
| Token                 | The Stellar Asset Contract members save in |
| Contribution amount   | Also the stake each member locks           |
| Cycle duration        |                                            |
| Maximum members       | Also the most cycles the circle runs       |
| First due date        | Optional                                   |
| Invite-only           |                                            |
| Factory and initiator |                                            |
| Contract code         | Group contracts have no upgrade function   |

## Reviewer checklist for changes to a constructor

- [ ] Every new config field is validated in `GroupConfig::is_valid` and
      covered in `susu-types/src/test.rs`
- [ ] The constructor still requires the factory's and the initiator's
      signatures
- [ ] A test shows the constructor rejects the invalid input
- [ ] The factory's narrowly scoped authorization still covers only the
      group's constructor (`susu-factory/src/deploy.rs`)
- [ ] The deployment playbook and this checklist are updated
