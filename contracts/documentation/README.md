# Susu contract documentation

How the Susu Soroban contracts are built, deployed, verified and operated.

## Deployed contracts (testnet)

| Contract          | Address / hash                                                     | Links                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `susu-factory`    | `CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH`         | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH) · [Lab](https://lab.stellar.org/r/testnet/contract/CB6LZHKCPFA3CJYGVKQHTDK75HQBXFQGUJ37RCZBWYJ7ITBSNMMDX3BH) |
| `susu-group` code | `7f25bbcc0107e405dd42d140c263a390deaffe2f79a5269950ad46a62193ae80` | [Upload tx](https://stellar.expert/explorer/testnet/tx/f748a72cd6509f08355524bbac8d7ddd401ab8af9deec1daa43f970766af82cf)                                                                                                                 |

Deployed 2026-12-23 in ledger 6406012. The full record is in
[environment-registry.toml](environment-registry.toml).

## Documents

| Document                                                               | Use it to                                                                      |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| [soroban.md](soroban.md)                                               | Set up the toolchain, build, test and run the quality checks                   |
| [deployment-checklist.md](deployment-checklist.md)                     | Gate a deployment: checks before, during and after, and the mainnet gate       |
| [deployment-playbook.md](deployment-playbook.md)                       | Deploy step by step, with the exact commands used on testnet                   |
| [init-guard-checklist.md](init-guard-checklist.md)                     | See what each constructor validates and why re-initialization can't happen     |
| [testnet-verification-report.md](testnet-verification-report.md)       | Read the scenarios run against the live testnet deployment, and the known risk |
| [operations-runbook.md](operations-runbook.md)                         | Pause creation, change the code for new circles, rotate the admin              |
| [environment-registry.toml](environment-registry.toml)                 | Look up contract IDs, hashes, ledgers and the backend's settings per network   |
| [environment-registry.example.toml](environment-registry.example.toml) | Copy the registry's schema for a new network                                   |

## Order for a new deployment

1. [soroban.md](soroban.md): build and test.
2. [deployment-checklist.md](deployment-checklist.md): sections 1 and 2.
3. [deployment-playbook.md](deployment-playbook.md): deploy, verify, record,
   wire up the backend.
4. [deployment-checklist.md](deployment-checklist.md): sections 3 and 4.
