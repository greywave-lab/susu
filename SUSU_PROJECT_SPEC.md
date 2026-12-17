# Susu — On-Chain Rotating Savings Circles on Stellar

Built for **Stellar Hacks: Full Orbit** (DoraHacks) — submission deadline Dec 29, 2026.

## 1. Concept

"Susu" is a trustless, on-chain version of the ancient West African/Caribbean rotating
savings & credit association (also known as Ajo, Esusu, Tanda, Hui, Chit Fund depending
on region). A group of members each contribute a fixed amount per cycle; one member
collects the full pot per cycle, rotating until everyone has received a payout once.

This system is centuries old and already runs informally across four continents. Susu
gives it a trustless settlement layer on Stellar: no organizer can run off with the pot,
contributions and payouts are enforced by a Soroban smart contract, and defaults are
handled transparently via staking/slashing instead of social pressure.

**Why this idea, for this hackathon:** not on Stellar's own "already built a lot" list
(mixers, x402 paywalls, agent registries, ZK KYC gates, proof-of-reserves, game clones).
Composes two of their listed "mild" building blocks (price-guard oracle, passkey +
sponsored transactions) around an original core contract.

## 2. Architecture

Three layers:

1. **Soroban smart contract** — source of truth: groups, membership, contributions,
   rotation state, slashing. Single contract (not a factory deploying one instance
   per group) managing all groups via an internal registry, built behind a defined
   **trait interface** — see Section 3. This keeps the build simple now and leaves
   the door open to a factory-per-group pattern later without changing how the
   frontend/backend call it.
2. **Backend/indexer (Supabase)** — mirrors on-chain events into Postgres for fast reads
   and realtime push updates to the frontend. Writes only from a trusted indexer
   service; frontend reads via Supabase client, writes go directly to the contract.
3. **Frontend** — wallet-connected web app (Freighter primary, passkey/smart-account as
   a stretch onboarding path).

## 3. Smart contract design

### Contract pattern: single contract, defined interface

One deployed contract manages every group as an internal record (not a factory
deploying a separate contract per group). Define the public functions as a **trait**
first, then implement it on the contract struct — this trait is the single source of
truth for what the contract can do, and both the frontend and the backend/indexer
should generate their client calls from this interface rather than hand-coding calls
against the implementation directly.

```rust
pub trait SusuContract {
    fn create_group(env: Env, creator: Address, contribution_amount: i128,
        contribution_asset: Address, cycle_length_secs: u64, max_members: u32) -> u64;
    fn join_group(env: Env, member: Address, group_id: u64);
    fn contribute(env: Env, member: Address, group_id: u64);
    fn advance_cycle(env: Env, group_id: u64);
    fn leave_group(env: Env, member: Address, group_id: u64);
    fn get_group(env: Env, group_id: u64) -> Group;
    fn get_membership(env: Env, group_id: u64, member: Address) -> Membership;
}
```

Why this matters: if the project later migrates to a factory-per-group pattern (a
legitimate stretch upgrade, and a good fit for Stellar's "shared executables"
building block), the interface signature stays identical — only the deployment
pattern changes underneath. Nothing calling the contract has to be rewritten.

### Storage

- `Group { id, creator, contribution_amount, contribution_asset, cycle_length_secs,
  max_members, members: Vec<Address>, payout_order: Vec<Address>, current_cycle: u32,
  created_at }`
- `Membership { group_id, member, joined_at, stake_locked, has_been_paid: bool,
  contributions: Map<cycle, bool>, penalty_count }` — `has_been_paid` drives the
  stake re-lock rule above and excludes already-paid members from future recipient
  selection
- `CycleState { group_id, cycle_number, contributions_received: u32, payout_recipient,
  payout_released: bool, deadline }`

### Entry points

| Function | Caller | Purpose |
|---|---|---|
| `create_group` | Creator | Set contribution amount, cycle length, member cap, payout order (sign-up order for MVP) |
| `join_group` | Member | Lock a stake (covers default risk on their own payout turn) |
| `contribute` | Member | Pay current cycle's contribution; checks oracle price if USD-pegged |
| `advance_cycle` | Anyone (permissionless keeper) | If all contributions in, release pot to recipient; if a member defaulted, slash their stake, mark penalty |
| `leave_group` | Member (pre-first-contribution only) | Refund stake, remove from rotation |
| `get_group` / `get_membership` | Read-only | Frontend/indexer polling |

### Key decisions

- **Payout order:** sign-up order for the core build. **Phase 2 upgrade:** hide the
  recipient until that cycle's contributions all close, using a commit-reveal scheme
  — each member submits a hidden hash when contributing, reveals it once everyone has
  paid, the contract combines the reveals into a random seed, and picks the recipient
  from members who haven't been paid yet. This only changes recipient selection, not
  the contribution/payout mechanics, so it layers on top of the core contract without
  reworking it. Don't use raw on-chain randomness (e.g. a block hash) for this — it's
  predictable/gameable; commit-reveal is the sound approach.
- **Stake sizing (by position, not flat):** default risk concentrates in members who
  have *already* received their payout — their only remaining reason to keep paying
  is protecting their stake. So:
  - **Before a member's payout:** a smaller stake is enough (they still want their
    turn, so they're naturally motivated to keep paying).
  - **After a member's payout:** re-lock a stake close to their remaining owed
    contributions before releasing the rest of that cycle's pot to them — this is
    what actually prevents early recipients from walking away.
  - **Simpler fallback if needed:** flat stake = 1–2x one contribution amount for
    everyone, released only once a member completes all their contributions.
- **Default handling:** missed contribution → stake slashed, cycle still advances
  (simpler rule — avoid partial-cover complexity).
- **Asset:** native XLM or an existing testnet stablecoin. No custom token logic.
- **Oracle:** Reflector, median of 2 feeds, reject stale/divergent prices, used to
  peg `contribution_amount` to USD value.

## 4. Backend — NestJS + Supabase

**Framework: NestJS.** Modular structure (modules/controllers/services + DI) so the
backend stays clean and easy to split across teammates, even though its actual job
is thin (indexer + a few REST reads).

**Why Supabase underneath:** managed Postgres, realtime subscriptions (push
cycle/contribution updates to clients instantly instead of polling), auto-generated
REST + client SDK. RLS is optional for reads (chain data is public anyway); lock
writes to the indexer's service-role key only — frontend never writes directly to
Supabase, and never through Nest either (Nest only reads for its REST endpoints).

### Nest module structure

- **`IndexerModule`** — subscribes to Soroban RPC `getEvents` and upserts into
  Supabase. Run as a scheduled task via `@nestjs/schedule` (polling) rather than a
  separate always-on process, to keep hosting simple.
- **`GroupsModule`** — REST controllers: `/groups`, `/groups/:id`,
  `/groups/:id/activity`, `/members/:address`, backed by a service that reads from
  Supabase.
- **`@nestjs/config`** — env vars: Supabase URL/keys, Soroban RPC endpoint.
- The Supabase JS client is injected as a provider, used by both modules.

**Realtime stays in Supabase, not Nest:** the frontend subscribes directly to
Supabase Realtime for live updates (`cycles`, `activity_feed`) — don't rebuild
WebSockets in Nest. Nest's job is indexing + REST reads only.

### Schema

- `groups` — id, contract_group_id, creator, contribution_amount, asset, cycle_length, max_members, status
- `members` — group_id, wallet_address, joined_at, stake_locked, penalty_count
- `cycles` — group_id, cycle_number, recipient, deadline, payout_released, released_at
- `contributions` — group_id, cycle_number, wallet_address, tx_hash, confirmed_at
- `activity_feed` — denormalized, one row per on-chain event, human-readable type + message, for the UI timeline

## 5. Frontend — build approach

**The UI has already been built via v0** (generated from `SUSU_V0_PROMPT.md`) — it's
a visual scaffold with mock data and no wallet/backend logic yet, covering all the
routes below. Claude Code's job on the frontend is **integration, not fresh UI
design**: take the existing v0-generated scaffold (already in the project folder)
and wire in real contract calls (via the trait interface), Supabase reads/realtime
subscriptions, and wallet connection state. Treat the v0 output's visuals/layout as
final unless something structurally needs to change to support real data — flag
those cases rather than silently rebuilding screens from scratch.

### Routes

1. `/` — Landing + connect wallet (Freighter primary; passkey path as stretch)
2. `/groups` — Dashboard: groups you're in, create/join actions
3. `/groups/new` — Create group form (amount, cycle length, max members, asset)
4. `/groups/:id` — **Core screen.** Rotation wheel visual (members arranged in a
   circle, current recipient highlighted, animates on cycle advance), contribute
   button, activity feed, payout history
5. `/groups/:id/join` — Join flow: stake confirmation + wallet signature
6. `/profile` — Wallet address, groups joined, cross-group reputation/penalty history

## 6. UI direction

Avoid generic neon-crypto/DeFi-dashboard look — undersells the "ancient tradition,
modern rails" narrative. Lean warm, trustworthy fintech aesthetic: adire/indigo-dye
inspired accents, terracotta/gold/deep-indigo palette, card-based layout (closer to
Flutterwave/Mono than a DeFi dashboard).

**Signature visual — the rotation wheel:** members arranged in a circle on the group
detail screen, current recipient highlighted/glowing, animates to the next member when
a cycle advances. Sells the core concept in 5 seconds without explanation.

Other patterns:
- Dashboard cards: avatar stack, pot size, countdown to next payout, "Your turn" badge
- Contribute flow: bottom-sheet modal, amount pre-filled from oracle, shown in both
  asset and local-currency equivalent, one confirm button
- Activity feed: icon-coded timeline (contribution / payout / penalty)
- Reputation: tiered badge rather than a raw number
- Progressive disclosure: hide contract IDs/tx hashes behind an expandable
  "Verify on-chain" link per action — clean for demo, one tap from proof for judges

## 7. Division of responsibility

Claude Code builds the contract, backend/indexer, and frontend code, with tests and
clear setup instructions. **Deployment is handled by the user, not Claude Code** —
this includes: deploying the Soroban contract to testnet/mainnet, provisioning the
Supabase project and running migrations, hosting the frontend, and managing any API
keys/secrets. Claude Code should produce ready-to-deploy code and precise deploy
instructions (exact commands, required env vars, no secrets committed) rather than
executing deploys itself.

**Sequencing note:** frontend integration (Section 5, build-order step 6) is
deliberately paused until the backend has been reviewed, adjusted, and deployed —
see the hold point in Section 8. Don't start wiring the frontend to a backend that
isn't deployed yet, even if the code looks done locally.

## 8. Build order (no calendar — sequence matters more than dates)

Build fully, in this order, so each piece is tested against a stable foundation
before the next one depends on it:

1. Define the `SusuContract` trait interface, then implement core logic
   (`create_group`, `join_group`, `contribute`, `advance_cycle`, `leave_group`) with
   unit tests, sign-up-order rotation and position-based stake locking
2. Default/penalty edge cases, then deploy to testnet — keep the contract ID and
   transaction hashes from here on
3. Oracle price-guard (Reflector) integration
4. NestJS backend: Supabase schema + `IndexerModule` + `GroupsModule` (see Section 4)
5. **Hold here.** Teammate reviews and adjusts the backend, then deploys it
   (Supabase project + NestJS service). Do not start step 6 until this is confirmed
   done — frontend integration depends on a deployed, stable backend to wire against,
   not a local/in-progress one.
6. Take the already-built v0 frontend scaffold and integrate: Freighter wallet
   connect, real contract calls via the trait interface, and Supabase reads/realtime
   — see Section 5
7. Commit-reveal recipient selection (Phase 2 upgrade — hides who gets paid each
   cycle until contributions close)
8. Passkey + sponsored transactions, as an onboarding path alongside Freighter
   (not a replacement — keep Freighter working throughout, since passkey/smart-account
   tooling on Stellar is newer and less documented than core Soroban)
9. `/profile` reputation route
10. Full end-to-end integration pass, including a deliberate default scenario
11. README, AGENTS.md ("How to run" section, no secrets), demo script/video

## 9. Submission requirements (DoraHacks)

- Public repo (GitHub/GitLab/Bitbucket), full source, clear README: what it does, who
  it's for, how to run it. State plainly if something is mocked/unfinished.
- Running on testnet or mainnet — include contract IDs and a few transaction hashes.
- Clear run instructions: setup steps, env vars (no secrets), one command to start the
  demo, in a "How to run" section of the README or an AGENTS.md file. A live link also
  works.
