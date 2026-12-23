# Testnet Verification Report

Verification of the Susu contracts deployed to testnet on 2026-12-23, run the
same day against the live factory with throwaway accounts. Nothing was
simulated: every step below was a real testnet transaction or a read of
on-chain state.

## Deployment under test

| What         | Value                                                                  |
| ------------ | ---------------------------------------------------------------------- |
| Factory      | `CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`             |
| Factory wasm | `53b4bb861e3e1e1500855bfe93ffce2e63324849724c018074ce0961aefafe06`     |
| Group wasm   | `7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80`     |
| Admin        | `GA5TBSBGERHVMEFBJGEM3KYMRLWO73Y2QRAV6P66GPEBOJ5ZMJUT7LLY`             |
| Token        | Native XLM, `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` |

Test accounts (throwaway, funded by Friendbot):

| Name            | Address                                                    | Role                      |
| --------------- | ---------------------------------------------------------- | ------------------------- |
| `susu-qa-alice` | `GAJUSNE6KRVC36CZUMFP4ORZKP5DXI2POAX3PDYGWNY4WUOFULFFNDAV` | Initiator                 |
| `susu-qa-bob`   | `GAOJPK5UUKDMTLB4P7HSTVXWNYWJCKIAEC5DXIOTQACYK54VWLE6SKQB` | Member                    |
| `susu-qa-carol` | `GCZ3SCZDOXFDBGESZA6HZKTU2WYKD6XMTY62CJLWTHGZEKIUHUEWPU2W` | Outsider (invite revoked) |

## Result

All scenarios behaved as specified. One design risk is noted at the end.

## 1. Factory state

| Check             | Expected        | Actual          |
| ----------------- | --------------- | --------------- |
| `admin`           | `GA5TBSBG…7LLY` | `GA5TBSBG…7LLY` |
| `group_wasm_hash` | `7f25bbcc…ae80` | `7f25bbcc…ae80` |
| `is_paused`       | `false`         | `false`         |
| `pending_admin`   | `null`          | `null`          |

## 2. Invite-only circle: full lifecycle

Circle `CDBQFS76SVLV6WLTQ55NFZ75OXQGXHJDDR6V2WJNRBEQNOM3Y7EINC2S`: 2 members,
1 XLM per cycle, 60-second cycles, invite-only, created by Alice.

| #   | Step                                                     | Expected                                                                                     | Actual                                                                                                     |
| --- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | Alice calls `create_group`                               | Circle deployed; Alice is member 0 with a 1 XLM stake                                        | ✅ One signature covered both the deployment and the stake (previously only tested with mocked signatures) |
| 2   | Factory `is_group`                                       | `true`                                                                                       | ✅                                                                                                         |
| 3   | Bob joins without an invite                              | `NotInvited`                                                                                 | ✅ `Error(Contract, #10)`                                                                                  |
| 4   | Bob calls `invite`                                       | Needs the initiator's signature                                                              | ✅ Refused: missing Alice's signature                                                                      |
| 5   | Alice invites Bob and Carol                              | Two `member_invited` events                                                                  | ✅                                                                                                         |
| 6   | Alice revokes Carol                                      | `invite_revoked`; `is_invited(Carol)` is `false`                                             | ✅                                                                                                         |
| 7   | Carol joins                                              | `NotInvited`                                                                                 | ✅ `Error(Contract, #10)`                                                                                  |
| 8   | Bob joins                                                | Circle full, starts on its own; cycle 1 pays Alice, due start + 60 s                         | ✅                                                                                                         |
| 9   | Alice and Bob contribute; Carol calls `advance` early    | Everyone paid, so it settles before the deadline: 2 XLM to Alice                             | ✅ Circle holds the 2 stakes (2 XLM)                                                                       |
| 10  | Only Bob pays cycle 2; `advance` before the deadline     | `CycleNotReady`                                                                              | ✅ `Error(Contract, #8)`                                                                                   |
| 11  | After the deadline, Carol (not a member) calls `advance` | Alice's stake covers her payment; Bob gets the full 2 XLM; stakes refunded; circle completes | ✅ `stake_slashed` 1 XLM, `payout_released` 2 XLM, `group_completed`                                       |
| 12  | Final state                                              | `Completed`; circle balance 0; Alice `missed_count` 1                                        | ✅                                                                                                         |

## 3. First due date

| #   | Step                                                                                                      | Expected                                         | Actual                                |
| --- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------- |
| 1   | `create_group` with a `first_due` in the past                                                             | Factory `InvalidConfig`                          | ✅ `Error(Contract, #6)`              |
| 2   | Circle `CB3EVVSL4R34INWALP4P4QJO5QLY4XKKSOY3AQ63LJFU5IIYUUO3YV5P`: Alice starts early, before `first_due` | Cycle 1 deadline equals `first_due`              | ✅                                    |
| 3   | Circle `CCCBNKFF2EATMAPVLLTW2GV6OBNXSMM72DLCXZC42XDH46MW7N525XP3`: Carol starts before `first_due`        | Needs the initiator's signature                  | ✅ Refused: missing Alice's signature |
| 4   | Same circle, Carol starts after `first_due`                                                               | Starts with no signature; cycle 1 due now + 60 s | ✅                                    |

## Circles left on testnet

| Circle                                                     | State after the run |
| ---------------------------------------------------------- | ------------------- |
| `CDBQFS76SVLV6WLTQ55NFZ75OXQGXHJDDR6V2WJNRBEQNOM3Y7EINC2S` | Completed           |
| `CB3EVVSL4R34INWALP4P4QJO5QLY4XKKSOY3AQ63LJFU5IIYUUO3YV5P` | Active (Alice, Bob) |
| `CCCBNKFF2EATMAPVLLTW2GV6OBNXSMM72DLCXZC42XDH46MW7N525XP3` | Active (Alice, Bob) |

The indexer will pick these up once the backend points at the factory. They
are test data.

## Known design risk: early recipients

A member who receives the pot early can stop paying afterwards and lose only
their stake, which is one contribution. In the 2-member run this evened out
(Alice received 2 XLM, paid 1 XLM, and lost her 1 XLM stake). In a circle of
_n_ members, the first recipient receives _n_ contributions but has paid in
only one contribution plus one stake when they receive it, so they can walk
away ahead. The members after them then get smaller pots once that stake is
used up.

This is how the stake was designed, not a bug. Options for later: a larger
stake for early positions, or holding back part of each payout until the
recipient's remaining contributions are paid. Until then, state it plainly
to users.

## How to repeat

[deployment-playbook.md](deployment-playbook.md), section 6, has the
commands. Create fresh throwaway accounts with
`stellar keys generate <name> --network testnet --fund`, and never use the
admin key for testing.
