# Susu webapp

The Next.js frontend for Susu: create or join a savings circle, contribute each
cycle, and watch the rotation move forward. See the [root README](../README.md)
for the project overview.

**Live app:** [susu-cycle.vercel.app](https://susu-cycle.vercel.app/)

## Status

- Circles come from the backend mirror (`GET /v1/groups...`), which the
  indexer keeps in step with the chain. There is no sample data for circles.
  Profiles and activity read the backend too; `NEXT_PUBLIC_DATA_SOURCE=mock`
  switches only those to sample data (`sampleWalletServices` in
  `lib/sample-data.ts`), which the e2e tests use. Profile edits (display name,
  avatar) always go to the backend, since they need a real session.
- Screens update live: they subscribe to the backend's event stream
  (`GET /v1/events/stream`, server-sent events) and reload in the background
  when a circle changes. If the stream is down they poll every 15 s.
- The profile page shows the wallet's real reputation (cycles completed,
  missed payments, contributions, payouts, circles joined and completed), its
  group contract IDs, and lets the signed-in wallet edit its display name and
  avatar. See [Profile and activity](#profile-and-activity).
- Names and avatars show wherever a member or creator appears: the members
  list, the rotation ring, this cycle's recipient, avatar stacks, the creator
  line on circle cards and in the circle's activity feed. They come with the
  circle data (each member's `profile` and the circle's `initiatorProfile`),
  so there is no request per member. A set display name replaces the short
  address, which stays beside it (names are self-chosen, neither unique nor
  verified); the viewer is always "You". Without an avatar image, or if it
  fails to load, the avatar is two characters of the address in a colour
  picked from it (`lib/people.ts`, `Avatar` in `components/susu/shared.tsx`).
- Wallet connection (Freighter and LOBSTR, via `@creit.tech/stellar-wallets-kit`)
  is wired up. Freighter is the kit's `VarialModule` (Freighter was renamed
  Varial; the kit's `modules/freighter` is an alias for it). On a desktop
  browser this talks to the Freighter/LOBSTR extension directly. Phones have
  no extensions, so there wallets connect over WalletConnect, which needs
  `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID`. See
  [Wallets on phones (WalletConnect)](#wallets-on-phones-walletconnect).
- Sign-in uses the backend's cookie session (see [Sign-in and session](#sign-in-and-session)):
  the header button connects a wallet and signs the backend's challenge, and
  `proxy.ts` sends signed-out visitors away from `/profile` and `/groups/new`.
- Every figure on screen comes from the circle's data, as the contracts and
  backend hold it: the pot, cycle, deadline, paid count, rotation and each
  member's stake and missed payments. Circles have no names (a circle is
  "50 XLM · Weekly" plus its short contract address), and there are no USD
  values or reputation tiers, because the contracts keep neither. The
  reputation figures are plain counts the backend takes from its mirror of
  the contracts.
- Contract writes are real: create a circle through the factory, then join,
  leave, start, contribute, settle (advance), invite and revoke, through
  the typed clients generated from the contracts (`lib/contracts/generated`),
  signed by the connected wallet. Each transaction shows its pending phases
  (preparing, waiting for the wallet, sending, confirming), then success
  with the hash and a "Verify on-chain" link, or the reason it failed with a
  retry. After success the screen waits until the backend shows the change.
  See [Contract calls](#contract-calls).

## Requirements

- Node 22 (see the root [`.nvmrc`](../.nvmrc))
- pnpm, at the exact version in the `packageManager` field of
  [`package.json`](package.json). If your corepack is too old to fetch it, run
  `npm install -g pnpm@<that version>`.

## Run locally

```bash
cd webapp
cp .env.example .env.local   # optional: defaults work without it
pnpm install
pnpm dev
```

Opens at http://localhost:3000.

## Environment variables

`NEXT_PUBLIC_` variables are public (sent to the browser). See
[`.env.example`](.env.example).

| Variable                                | Default                               | Meaning                                                                                                                  |
| --------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_API_BASE_URL`              | `/api`                                | Backend base URL. `/api` means the webapp's own origin, which forwards requests to the backend                           |
| `NEXT_PUBLIC_STELLAR_NETWORK`           | `testnet`                             | `testnet`, `public` or `futurenet`: which network the wallet signs for                                                   |
| `NEXT_PUBLIC_STELLAR_RPC_URL`           | `https://soroban-testnet.stellar.org` | Soroban RPC for simulating and sending transactions. Required on `public` (SDF runs no free mainnet RPC)                 |
| `NEXT_PUBLIC_FACTORY_CONTRACT_ID`       | the testnet factory `CB6LZHKC…DX3BH`  | The Susu factory that creates circles. Required on `public` and `futurenet`                                              |
| `NEXT_PUBLIC_DATA_SOURCE`               | `api`                                 | `mock` switches profiles and activity to sample data (e2e tests). Circles and transactions are always real               |
| `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` | none                                  | Turns on WalletConnect, the only way phones connect a wallet (see [Wallets on phones](#wallets-on-phones-walletconnect)) |

`/api/*` is forwarded to the backend by a rewrite in `next.config.mjs`
(`lib/api/backend-url.mjs`): to `https://susu-service.onrender.com` on Vercel
and `http://localhost:4000` locally. Set `BACKEND_URL` (server-side, read at
build time) to point it elsewhere. The browser only talks to the webapp's
origin, so the backend's session cookie is first-party and no CORS is needed.

## Scripts

| Command                   | What it does                                                             |
| ------------------------- | ------------------------------------------------------------------------ |
| `pnpm dev`                | Start the dev server                                                     |
| `pnpm build`              | Production build. Fails on type errors                                   |
| `pnpm start`              | Serve the production build                                               |
| `pnpm typecheck`          | Type-check everything, including tests                                   |
| `pnpm test`               | Unit and component tests (Vitest + React Testing Library)                |
| `pnpm test:watch`         | The same, re-running on change                                           |
| `pnpm e2e`                | End-to-end tests (Playwright) at desktop, tablet and mobile widths       |
| `pnpm contracts:bindings` | Regenerate the typed contract clients from the built contracts           |
| `pnpm format`             | Format with Prettier (rules in the root [`.prettierrc`](../.prettierrc)) |
| `pnpm format:check`       | Check formatting, as CI does                                             |

## Architecture

Each layer depends only on the one below it, through interfaces, so any layer
can be swapped or faked in tests.

```
app/ (routes)
  └─ components/susu/   screens and UI pieces
       └─ hooks/        useCircles, useCircle, useInvites, useWalletOverview,
                        useCircleActivity, useWalletActivity, useMyProfile, useViewerAddress
                        useLiveVersion (live updates)
            └─ components/providers/services-provider.tsx   injects the services
                 └─ services/   CirclesService, MembersService, ActivityService, ProfileService, SusuContractService
                      ├─ Api*        read from (and write profiles to) the backend through lib/api
                      ├─ Soroban*    contract calls through lib/contracts, signed by the wallet
                      └─ sampleWalletServices   sample profiles and activity (NEXT_PUBLIC_DATA_SOURCE=mock)
                           └─ lib/   api client, live events, contract clients, domain types, formatting
```

| Path                    | Contents                                                                                                                                                                                                                                                                                                                     |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                  | App Router routes. Each page renders one screen. `app/providers.tsx` mounts the client-side providers                                                                                                                                                                                                                        |
| `components/layout/`    | App shell, top nav, bottom nav, and the nav item config                                                                                                                                                                                                                                                                      |
| `components/susu/`      | Screens and Susu UI pieces (cards, activity feed, loading and error states)                                                                                                                                                                                                                                                  |
| `components/providers/` | `ServicesProvider` and `useServices()`, `WalletProvider` and `useWallet()`, `SessionProvider` and `useSession()`                                                                                                                                                                                                             |
| `components/ui/`        | shadcn/ui primitives                                                                                                                                                                                                                                                                                                         |
| `hooks/`                | Data hooks over the services. Each returns `{ status, data, error }`                                                                                                                                                                                                                                                         |
| `services/`             | Service interfaces and their implementations. `services/index.ts` builds them; `services/wallet/wallet-signer.ts` signs through the wallet kit                                                                                                                                                                               |
| `lib/contracts/`        | `generated/`: typed clients from `stellar contract bindings typescript`. `clients.ts`: the slice the app calls. `config.ts`: network, RPC, factory. `errors.ts`: error codes → messages                                                                                                                                      |
| `lib/api/`              | The HTTP client. It sends `credentials: 'include'` so the backend's httpOnly session cookie travels with every request. The webapp never stores tokens, including in localStorage. `live-events.ts`: the SSE client                                                                                                          |
| `lib/domain/`           | Types the UI works with. They mirror the backend's API responses                                                                                                                                                                                                                                                             |
| `lib/circles/`          | `rules.ts`: who may join, leave, start, contribute, settle and invite, mirroring the contracts. `view.ts`: titles, pot, status. `create-form.ts`: the `GroupConfig` checks                                                                                                                                                   |
| `lib/validation/`       | `rules.ts`: every input rule (addresses, amount, cycle, members, first due date, invites, pagination), mirroring the contracts and the backend                                                                                                                                                                               |
| `lib/stellar/`          | Address validation and shortening, the asset list per network, explorer links                                                                                                                                                                                                                                                |
| `lib/profile/`          | `rules.ts`: display name and avatar rules, mirroring the backend                                                                                                                                                                                                                                                             |
| `lib/people.ts`         | How to name a wallet: "You", display name with short address, or short address                                                                                                                                                                                                                                               |
| `lib/activity.ts`       | Turns contract events into feed entries                                                                                                                                                                                                                                                                                      |
| `lib/`                  | Formatting helpers and sample data                                                                                                                                                                                                                                                                                           |
| `test/`                 | Test helpers: `renderWithServices`, `test/fixtures/circles.ts` (in-memory circles, a fake contract service that records calls, a silent live stream), and `test/fixtures/session.ts` (a fake backend and wallet signer for sign-in), and `test/fixtures/profile.ts` (wallet overview, events, fake services and HTTP client) |
| `e2e/`                  | Playwright specs. `e2e/support/mock-api.ts` serves the backend API from sample data                                                                                                                                                                                                                                          |

### Backend routes used

The API is versioned: the HTTP client prefixes every path with
`API_VERSION` (`'v1'`, in `lib/api/config.ts`), so `GET /groups` is sent as
`/api/v1/groups` and `next.config.mjs` rewrites `/api/*` to the backend.
Services name paths without the version.

| Service           | Route                                              | Returns                                                                         |
| ----------------- | -------------------------------------------------- | ------------------------------------------------------------------------------- |
| `CirclesService`  | `GET /v1/groups`                                   | Circles anyone can browse (invite-only ones are hidden)                         |
| `CirclesService`  | `GET /v1/groups/:address`                          | One circle with members and cycles                                              |
| `CirclesService`  | `GET /v1/groups/:address/invites`                  | An invite-only circle's open invites                                            |
| `MembersService`  | `GET /v1/members/:address`                         | A wallet's circles, created circles, group contract IDs, reputation and profile |
| `ActivityService` | `GET /v1/groups/:address/activity`                 | A circle's contract events                                                      |
| `ActivityService` | `GET /v1/members/:address/activity?limit=&before=` | Events across every circle the wallet is in or created, paged by ledger         |
| `ProfileService`  | `GET /v1/me`                                       | The signed-in wallet's overview (401 when not signed in)                        |
| `ProfileService`  | `PATCH /v1/me/profile`                             | Set or clear the display name                                                   |
| `ProfileService`  | `POST /v1/me/avatar/upload-url`                    | A signed Supabase Storage upload URL for the avatar                             |
| `ProfileService`  | `POST /v1/me/avatar`                               | Save the uploaded avatar's path                                                 |
| `ProfileService`  | `DELETE /v1/me/avatar`                             | Remove the avatar                                                               |
| live updates      | `GET /v1/events/stream?circle=…`                   | Server-sent `chain_event` / `circle_updated` messages                           |
| `AuthService`     | `POST /v1/auth/challenge`                          | A challenge transaction for the wallet to sign                                  |
| `AuthService`     | `POST /v1/auth/verify`                             | Sets the `susu_session` cookie                                                  |
| `AuthService`     | `GET /v1/auth/me`                                  | Who the cookie belongs to (401 means signed out)                                |
| `AuthService`     | `POST /v1/auth/logout`                             | Clears the cookie                                                               |

### Sign-in and session

The session is the backend's httpOnly `susu_session` cookie. The webapp
never sees the token and keeps nothing in localStorage. Because `/api/*` is
rewritten to the backend, the cookie is set on the webapp's own origin.

1. The header button (`components/layout/session-button.tsx`) calls
   `useSession().signIn()`. If a wallet is remembered from last time, it first
   asks the wallet which account it will sign with
   (`confirmWalletAddress`): an extension may have switched accounts (and
   asking also shows its "connect this site" prompt if the site isn't
   connected for that account), and a WalletConnect session may have ended.
   It signs in with the account the wallet reports, or opens the wallet
   picker when the wallet must be connected again.
2. `services/auth/sign-in.ts` asks `POST /auth/challenge` for a challenge
   transaction, has the wallet sign it with the `networkPassphrase` the
   challenge names (`services/wallet/wallet-signer.ts`), and sends it to
   `POST /auth/verify`. The challenge is never submitted to the network.
3. The backend sets the cookie. `SessionProvider` reads `GET /auth/me` on
   load, so the session survives reloads until the cookie expires.
4. Signing out calls `POST /auth/logout` and disconnects the wallet.

While the wallet holds the signature request, the button says "Approve in
your wallet..." (with a phone wallet, "Approve in your wallet app..."), so a
pending popup or phone prompt doesn't look like a hung page. The sign-in
prompt under the header also shows on any page while a phone wallet waits
(with an "Open LOBSTR"-style link when the app gave one) and whenever
connecting or signing in failed, since the button's tooltip can't be seen on
a phone.

`useSession()` returns:

| Field                  | Meaning                                                               |
| ---------------------- | --------------------------------------------------------------------- |
| `status`               | `'loading'`, `'signed-out'` or `'signed-in'`                          |
| `walletAddress`        | The signed-in wallet, or `null`                                       |
| `profile`              | Its backend profile, or `null`                                        |
| `isSigningIn`, `error` | Progress of the last sign-in, and why it failed (declined, 401...)    |
| `signInStep`           | `'connecting'`, `'signing'` (waiting on the wallet) or `'verifying'`  |
| `walletApp`            | While a phone wallet is asked to sign: its name and a link to open it |
| `signIn()`             | Confirm or connect the wallet, sign the challenge, verify             |
| `clearError()`         | Forget the last error                                                 |
| `signOut()`            | Clear the cookie and disconnect the wallet                            |
| `refresh()`            | Re-read `GET /auth/me`                                                |

`proxy.ts` (Next.js 16's renamed `middleware.ts`) runs before `/profile` and
`/groups/new`. With no `susu_session` cookie it redirects to
`/?signin=1&next=<page>`; the app shell then shows a sign-in prompt and
returns to that page once signed in. `next` is only followed when it is a
path on this site. The proxy only checks that the cookie exists, since the
backend holds the signing secret. The backend still checks the session on
every request that needs one.

The tests (`services/auth/*.test.ts`,
`components/providers/session-provider.test.tsx`,
`components/layout/session-button.test.tsx`, `sign-in-prompt.test.tsx`,
`proxy.test.ts`, `lib/auth/route-guard.test.ts`) use a fake `WalletSigner`
and a fake backend (`test/fixtures/session.ts`), so no wallet or network is
needed.

### Error handling

The backend answers errors as
`{ statusCode, error, message, errors?: [{ path, message }] }`. The client
turns them into an `ApiError` with `status`, `code` (the `error` name),
`message` and `fieldErrors` (`error.fieldError('limit')` for one field).
`message` may also be a list; the first entry is used.

- `429 Too Many Requests` reads `Retry-After` into `retryAfterSeconds`, and the
  message becomes "Too many requests. Try again in 12s."
- A network failure is an `ApiError` with status `0`.
- `404` on a circle shows "We couldn't find that circle."

With `NEXT_PUBLIC_DATA_SOURCE=mock` and no wallet connected, the screens act
as the sample "you" (`useViewerAddress`) and say so on the page. Transactions
still need a real wallet: they fail with "Connect a wallet to sign this
transaction."

## Wallets on phones (WalletConnect)

Phone browsers have no wallet extensions. The way a phone user connects is
WalletConnect: Susu shows a connection request, the Varial (Freighter) or
LOBSTR app on the same phone approves it, and from then on every signature
(the sign-in challenge and every contract call) is approved in that app.

How it's wired (`services/wallet/wallet-service.ts`):

- The kit's `WalletConnectModule` is registered only when
  `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` is set and the network has a
  WalletConnect chain (`stellar:testnet` or `stellar:pubnet`; futurenet has
  none). The session asks for the configured network's chain: the kit
  defaults to mainnet only, which would make the wallet refuse every testnet
  signature.
- The WalletConnect modal lists only Varial and LOBSTR (`includeWalletIds`,
  no "all wallets"), with email/social login off, and follows the site's
  light/dark theme.
- On a phone only WalletConnect is offered (the extension entries would only
  be "Install" links; the kit's own `hideUnsupportedWallets` option isn't
  applied in 2.8, so the extension modules aren't registered there). On a
  desktop the extensions are listed and WalletConnect is there too (as a QR
  code for the phone).
- Inside the Varial mobile app's own browser the kit connects through
  WalletConnect directly, with no picker.
- The WalletConnect client starts in the background; connecting and signing
  wait for it (up to 6 s) instead of showing it as unavailable.
- Sessions survive reloads (the WalletConnect client and the kit keep them in
  the browser). Before sign-in, a session that ended is dropped and the
  picker opens again.
- `signWithWallet` gives a phone wallet 3 minutes to answer, then fails with
  "Your wallet didn't respond in time...". Declined requests, ended sessions
  and a client still starting each get a plain message
  (`services/wallet/wallet-errors.ts`).
- With no project ID, a phone user who taps sign-in is told that wallet
  extensions don't work on phones and to use a desktop browser.

Turning it on (once per deployment):

1. Create a free project at [cloud.reown.com](https://cloud.reown.com)
   (Reown is WalletConnect's company) and copy its project ID.
2. In the project's settings, add the site's domains to the allowed domains:
   `susu-cycle.vercel.app`, and `localhost` for local testing.
3. Set `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` to that ID in Vercel (Project
   → Settings → Environment Variables, Production and Preview) and in
   `.env.local` for local runs.
4. Redeploy: `NEXT_PUBLIC_*` values are built into the bundle.

What's known about wallet support: the WalletConnect Stellar spec defines
`stellar_signXDR` (sign a whole transaction envelope, which covers Soroban
contract calls), and LOBSTR and Varial are the Stellar wallets the kit
features for WalletConnect. Whether each app's current version shows and
signs Soroban contract calls over WalletConnect hasn't been checked on a real
phone yet; test sign-in and a contribution on testnet with each app before
relying on it.

## Contract calls

`services/contracts/soroban-susu-contract-service.ts` sends every write:

1. **Simulate.** The generated client builds the call with the connected
   wallet as source and simulates it on the RPC. Contract errors show up here,
   before the wallet is asked anything.
2. **Sign.** The wallet kit asks the wallet to sign
   (`services/wallet/wallet-signer.ts`).
3. **Send and confirm.** The SDK submits it and waits for the ledger.
4. **Wait for the backend.** The screen polls until the indexer has stored an
   event from that transaction (`lib/contracts/wait-for-indexer.ts`), then
   reloads. A new circle waits until `GET /groups/:address` finds it.

Failures become a `ContractCallError` (`lib/contracts/errors.ts`) with a
message for people, e.g. `Error(Contract, #10)` from a group becomes "This
circle is invite-only and your wallet hasn't been invited." It also
recognises a declined signature, an unfunded account and a low token balance.
The codes are the contracts' `GroupError` and `FactoryError`, which never
change.

The clients in `lib/contracts/generated/` are generated, not hand-written.
After changing a contract's interface, rebuild and regenerate:

```bash
(cd ../contracts && stellar contract build)
pnpm contracts:bindings
```

Each generated file records the sha256 of the wasm it came from; compare it
with the deployed wasm hash in
[`contracts/documentation/environment-registry.toml`](../contracts/documentation/environment-registry.toml).

## What the contracts enforce, and how the UI says it

- Creating and joining are wallet transactions that lock a stake equal to one
  contribution. The stake covers a missed payment and whatever is left is
  refunded when the circle completes. Members can leave, with a refund, until
  the circle starts.
- Payout order is sign-up order: the creator is paid in cycle 1.
- The create form maps to `GroupConfig`: asset (XLM or USDC), contribution,
  cycle length (weekly, every 2 weeks, monthly = 30 days), 2–12 members, an
  optional first due date (in the future, at most a year ahead) and
  **invite-only**.
- A circle starts when full, when its creator starts it (2+ members), or by
  anyone once the first due date has passed.
- In an invite-only circle the creator invites up to 20 wallet addresses at a
  time and can revoke invites until the circle starts. Invites and membership
  are public on-chain, which is why the UI says "invite-only", not "private".
- The invite link is `/groups/<circle address>/join`.

## Validation rules

All in `lib/validation/rules.ts`. They match the contracts' `GroupConfig` and
the backend's request checks, so a form only submits what both accept.

| Input                     | Rule                                                                   |
| ------------------------- | ---------------------------------------------------------------------- |
| Wallet address            | A `G…` account strkey with a valid checksum                            |
| Circle and asset address  | A `C…` contract strkey with a valid checksum                           |
| Contribution amount       | Above 0, at most 7 decimal places                                      |
| Cycle length              | 60 seconds to 31,536,000 seconds (365 days)                            |
| Maximum members           | 2 to 12                                                                |
| First contribution due    | Optional; after now and at most 365 days ahead                         |
| Invites                   | 1 to 20 unique `G…` addresses per call, not already invited or members |
| Pagination (`/v1/groups`) | `limit` 1–100 (default 20), `offset` 0 or more                         |
| Activity (`?limit=`)      | 1–100 (default 50)                                                     |
| Display name              | Trimmed, at most 40 characters, no control characters; empty clears it |
| Avatar                    | PNG, JPEG or WebP, 1 byte to 2 MB                                      |

Forms check as you type: errors show under the field (`aria-invalid`,
`aria-describedby`, `role="alert"`) and the submit button stays disabled
until the form is valid. This covers the create form, the invite box and the
"Have an invite?" box. A circle address in the URL (`/groups/:address`,
`/groups/:address/join`) is checked before any API call; an invalid one shows
"That link doesn't point to a circle".

Strkeys are checked by `lib/stellar/address.ts` (base32, version byte and
CRC16), so the webapp needs neither zod nor the Stellar SDK for this.

## Profile and activity

- **Reputation.** `/profile` shows the `reputation` the backend returns with
  `GET /v1/members/:address`: cycles completed, missed payments,
  contributions made, payouts received, circles joined and circles completed,
  plus circles created and the stake still locked. They're counts of
  on-chain facts, not scores.
- **Group contracts.** Every circle the wallet is in or created
  (`groupContractIds`), each with a link to its page and to the contract on
  stellar.expert.
- **Editing.** The display name and avatar are off-chain and need a session.
  The page calls `GET /v1/me`; a 401 shows "Sign in to edit your profile.",
  and a session for a different wallet says which one is signed in.
- **Avatar upload.** The file is checked in the browser (type and size, as
  the backend does), then `POST /v1/me/avatar/upload-url` returns a signed
  Supabase Storage URL for a path under the wallet's own folder. The browser
  `PUT`s the image there directly, so image bytes never pass through the
  API, and `POST /v1/me/avatar` records the path. If storage rejects the
  upload, the path isn't saved.
- **Activity.** `/activity` is the wallet's timeline across all its circles
  (`GET /v1/members/:address/activity`), newest first, 50 events at a time
  with "Load older activity" (`before=` the oldest ledger shown). The filter
  narrows it to one circle (`GET /v1/groups/:address/activity`). Every entry
  has "Verify on-chain", which shows the transaction and ledger and links to
  the transaction on stellar.expert for `NEXT_PUBLIC_STELLAR_NETWORK`.

## Circle status

Circles show the contract's stage in plain words: **Forming**, **Active** or
**Completed**, with one line of detail (e.g. "3 of 6 joined", "Cycle 2 of 4").
Deadlines show as a countdown and the exact UTC time, e.g.
"2 days, 4 hrs left · Jan 12, 2027, 10:00 AM UTC".

## Navigation

Mobile first:

- **Small screens (760px and below):** a fixed bottom tab bar with icons and
  short labels: Home, Circles, Create (raised centre action), Activity,
  Profile. It pads itself with `env(safe-area-inset-bottom)` for notched phones,
  and the page reserves space so content is never hidden behind it.
- **Wider screens:** text links in the header (Home, My circles, Activity, My
  profile). The bottom bar is hidden.
- **Header:** sticky on every screen size, so the logo, nav and wallet button
  stay at the top while the page scrolls. It spans the full width, layered
  above page content and below dialogs and the wallet picker.
  `scroll-padding-top` keeps sections scrolled into view clear of it.

The current tab is marked with `aria-current="page"`. Items are configured in
`components/layout/nav-items.ts`.

## Light and dark themes

The header's sun/moon button switches themes and saves the choice in
`localStorage` (`susu-theme`). With nothing saved, the app follows the system
setting, including when it changes.

- `<html data-theme="light|dark">` is the only switch the CSS reads. An inline
  script in `app/layout.tsx` sets it before first paint (saved choice, else the
  system preference), so there is no flash of the wrong theme, and
  `components/layout/theme-toggle.tsx` keeps it in step afterwards.
- Light colours live in `app/globals.css`. The dark theme ("midnight ink with
  ember accents") lives in `app/theme-dark.css`: it overrides the shared tokens
  (surfaces, text, accents, header, footer, buttons), then the components whose
  light colours are literals. Only colours change between themes, never layout.
- In dark mode the primary button turns coral with dark text, the footer is a
  shade darker than the page rather than a navy slab, and pastel chips become
  translucent tints of the same accent.
- `app/theme-contrast.test.ts` reads both stylesheets and checks the WCAG
  contrast of every text/surface pair (4.5:1 for text, plus the button, footer,
  chips and avatar initials), so a colour change that hurts readability fails
  the tests.

## End-to-end tests

Playwright runs every spec in three projects:

| Project   | Viewport | Navigation               |
| --------- | -------- | ------------------------ |
| `desktop` | 1280×800 | Top nav                  |
| `tablet`  | 820×1180 | Top nav (touch enabled)  |
| `mobile`  | 390×844  | Bottom tab bar (Pixel 7) |

`e2e/layout.spec.ts` checks every route at each width: the header stays at the
top after scrolling, nothing scrolls sideways, and the right navigation shows.
It also checks the wallet button, the contribute sheet, a join attempt
without a wallet (the failed state) and the create form.

`e2e/responsive.spec.ts` checks that no page scrolls sideways at 320, 360,
375, 390 and 414px (mobile project) and at 768, 820, 1024, 1280 and 1440px
(desktop project), on every route and with the transaction sheet open. It
names any element that sticks out of the viewport, and it pauses running
animations and checks them at eight points of their cycle, because a page
can fit at load and overflow a few seconds later. That is how the landing
page's spinning ring overflowed: a rotating box grows with its angle (a
300px ring is 424px wide at 45°). So anything decorative that rotates sits
inside a fixed, clipping wrapper (`.orbit-track`), and only the inside spins.

`e2e/support/mock-api.ts`
answers `/api/v1/*` from the sample data, the build uses
`NEXT_PUBLIC_DATA_SOURCE=mock` (set in `playwright.config.ts` and in CI), and
requests to other hosts are blocked, so no backend, wallet or network is
needed.

```bash
pnpm exec playwright install chromium   # once
pnpm e2e                                # all projects
pnpm e2e --project=tablet               # one width
```

## Routes

| Route               | Screen                                                                     |
| ------------------- | -------------------------------------------------------------------------- |
| `/`                 | Landing                                                                    |
| `/groups`           | My circles dashboard                                                       |
| `/groups/new`       | Create a circle (needs sign-in)                                            |
| `/groups/[id]`      | Circle detail: rotation, actions, members, invites, activity               |
| `/groups/[id]/join` | Join a circle (the invite link)                                            |
| `/activity`         | Timeline across your circles, filterable by circle                         |
| `/profile`          | Reputation, group contracts, circles; edit name and avatar (needs sign-in) |

## Testing

- **Unit and component tests** live next to the code as `*.test.ts(x)`. Wrap
  components that use data hooks in `renderWithServices` from `test/render.tsx`
  and pass fake services to control what they see.
- **E2E tests** live in `e2e/`. Playwright starts the app itself: `next dev`
  locally (reusing one if it's already running), `next start` in CI. Install
  the browser once with `pnpm exec playwright install chromium`.

CI runs format check, typecheck, unit tests and build in one job, and the
Playwright suite in another.

## Deployment

Deployed on Vercel from this folder as the Vercel project **`susu`** (so the
URL is `susu-<team>.vercel.app`, or `susu.vercel.app` if that name is free).

[`vercel.json`](vercel.json) installs and builds with the exact pnpm in
`package.json` (`packageManager`, 12.3.4), so Vercel builds the same way as CI
and local runs. Vercel's own pnpm detection goes by the lockfile version and
would pick an older pnpm.

First deploy with the [Vercel CLI](https://vercel.com/docs/cli)
(`npm i -g vercel`, then `vercel login`):

```bash
cd webapp
pnpm vercel:link      # links this folder to the Vercel project "susu" (creates it if needed)
pnpm deploy:preview   # preview deployment
pnpm deploy:prod      # production deployment
```

Link before the first deploy. A bare `vercel` in an unlinked folder offers
the folder name, `webapp`, as the project name. The link is stored in
`.vercel/` (gitignored), so each machine links once.

Set the [environment variables](#environment-variables) in the Vercel project
(Settings → Environment Variables) or with `vercel env add`. On testnet the
defaults work. Leave `NEXT_PUBLIC_DATA_SOURCE` unset (or remove it) in
production; `NEXT_PUBLIC_` values are baked in at build time, so redeploy
after changing one.
