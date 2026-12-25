# Susu webapp

The Next.js frontend for Susu: create or join a savings circle, contribute each
cycle, and watch the rotation move forward. See the [root README](../README.md)
for the project overview.

## Status

- Screens read data through services and hooks, not hardcoded arrays. By
  default the services serve sample data (`lib/sample-data.ts`). Switching
  `NEXT_PUBLIC_DATA_SOURCE` to `api` makes them read from the backend once it
  is deployed.
- Wallet connection (Freighter and LOBSTR, via `@creit.tech/stellar-wallets-kit`)
  is wired up. Freighter is the kit's `VarialModule` (Freighter was renamed
  Varial; the kit's `modules/freighter` is an alias for it). On a desktop
  browser this talks to the Freighter/LOBSTR extension directly; on mobile,
  where there's no extension, set `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID`
  (free at [cloud.reown.com](https://cloud.reown.com)) so it can deep-link
  into an already-installed wallet app over WalletConnect instead of sending
  the user to the wallet's download page.
- Sign-in uses the backend's cookie session (see [Sign-in and session](#sign-in-and-session)):
  the header button connects a wallet and signs the backend's challenge, and
  `proxy.ts` sends signed-out visitors away from `/profile` and `/groups/new`.
- Every figure on screen comes from the circle's data, as the contracts and
  backend hold it: the pot, cycle, deadline, paid count, rotation and each
  member's stake and missed payments. Circles have no names (a circle is
  "50 XLM · Weekly" plus its short contract address), and there are no USD
  values or reputation tiers, because the contracts keep neither.
- Contract writes (create, join, leave, start, contribute, settle, invite,
  revoke invite) have an interface and a mock implementation. The real one, using the connected wallet to sign and
  the generated contract clients, comes in `feat/frontend-group-flows`.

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

| Variable                   | Default | Meaning                                                                                        |
| -------------------------- | ------- | ---------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_DATA_SOURCE`  | `mock`  | `mock` serves sample data. `api` reads from the backend                                        |
| `NEXT_PUBLIC_API_BASE_URL` | `/api`  | Backend base URL. `/api` means the webapp's own origin, which forwards requests to the backend |

`/api/*` is forwarded to the backend by a rewrite in `next.config.mjs`
(`lib/api/backend-url.mjs`): to `https://susu-service.onrender.com` on Vercel
and `http://localhost:4000` locally. Set `BACKEND_URL` (server-side, read at
build time) to point it elsewhere. The browser only talks to the webapp's
origin, so the backend's session cookie is first-party and no CORS is needed.

## Scripts

| Command             | What it does                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `pnpm dev`          | Start the dev server                                                     |
| `pnpm build`        | Production build. Fails on type errors                                   |
| `pnpm start`        | Serve the production build                                               |
| `pnpm typecheck`    | Type-check everything, including tests                                   |
| `pnpm test`         | Unit and component tests (Vitest + React Testing Library)                |
| `pnpm test:watch`   | The same, re-running on change                                           |
| `pnpm e2e`          | End-to-end tests (Playwright) at desktop, tablet and mobile widths       |
| `pnpm format`       | Format with Prettier (rules in the root [`.prettierrc`](../.prettierrc)) |
| `pnpm format:check` | Check formatting, as CI does                                             |

## Architecture

Each layer depends only on the one below it, through interfaces, so any layer
can be swapped or faked in tests.

```
app/ (routes)
  └─ components/susu/   screens and UI pieces
       └─ hooks/        useCircles, useCircle, useInvites, useWalletOverview,
                        useCircleActivity, useActivityFor, useViewerAddress
            └─ components/providers/services-provider.tsx   injects the services
                 └─ services/   CirclesService, MembersService, ActivityService, SusuContractService
                      ├─ Api*     read from the backend through lib/api
                      └─ Mock*    sample data and fake transactions
                           └─ lib/   api client, domain types, formatting, sample data
```

| Path                    | Contents                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                  | App Router routes. Each page renders one screen. `app/providers.tsx` mounts the client-side providers                                                                             |
| `components/layout/`    | App shell, top nav, bottom nav, and the nav item config                                                                                                                           |
| `components/susu/`      | Screens and Susu UI pieces (cards, activity feed, loading and error states)                                                                                                       |
| `components/providers/` | `ServicesProvider` and `useServices()`, `WalletProvider` and `useWallet()`, `SessionProvider` and `useSession()`                                                                  |
| `components/ui/`        | shadcn/ui primitives                                                                                                                                                              |
| `hooks/`                | Data hooks over the services. Each returns `{ status, data, error }`                                                                                                              |
| `services/`             | Service interfaces with API and mock implementations. `services/index.ts` picks them from the environment                                                                         |
| `lib/api/`              | The HTTP client. It sends `credentials: 'include'` so the backend's httpOnly session cookie travels with every request. The webapp never stores tokens, including in localStorage |
| `lib/domain/`           | Types the UI works with. They mirror the backend's API responses                                                                                                                  |
| `lib/circles/`          | `rules.ts`: who may join, leave, start, contribute, settle and invite, mirroring the contracts. `view.ts`: titles, pot, status. `create-form.ts`: the `GroupConfig` checks        |
| `lib/validation/`       | `rules.ts`: every input rule (addresses, amount, cycle, members, first due date, invites, pagination), mirroring the contracts and the backend                                    |
| `lib/stellar/`          | Address validation and shortening, the asset list per network, explorer links                                                                                                     |
| `lib/activity.ts`       | Turns contract events into feed entries                                                                                                                                           |
| `lib/`                  | Formatting helpers and sample data                                                                                                                                                |
| `test/`                 | Test helpers, e.g. `renderWithServices`                                                                                                                                           |
| `e2e/`                  | Playwright specs                                                                                                                                                                  |

### Backend routes used

The API is versioned: the HTTP client prefixes every path with
`API_VERSION` (`'v1'`, in `lib/api/config.ts`), so `GET /groups` is sent as
`/api/v1/groups` and `next.config.mjs` rewrites `/api/*` to the backend.
Services name paths without the version.

| Service           | Route                              | Returns                                                 |
| ----------------- | ---------------------------------- | ------------------------------------------------------- |
| `CirclesService`  | `GET /v1/groups`                   | Circles anyone can browse (invite-only ones are hidden) |
| `CirclesService`  | `GET /v1/groups/:address`          | One circle with members and cycles                      |
| `CirclesService`  | `GET /v1/groups/:address/invites`  | An invite-only circle's open invites                    |
| `MembersService`  | `GET /v1/members/:address`         | A wallet's circles, created circles and profile         |
| `ActivityService` | `GET /v1/groups/:address/activity` | A circle's contract events; merged across circles here  |
| `AuthService`     | `POST /v1/auth/challenge`          | A challenge transaction for the wallet to sign          |
| `AuthService`     | `POST /v1/auth/verify`             | Sets the `susu_session` cookie                          |
| `AuthService`     | `GET /v1/auth/me`                  | Who the cookie belongs to (401 means signed out)        |
| `AuthService`     | `POST /v1/auth/logout`             | Clears the cookie                                       |

### Sign-in and session

The session is the backend's httpOnly `susu_session` cookie. The webapp
never sees the token and keeps nothing in localStorage. Because `/api/*` is
rewritten to the backend, the cookie is set on the webapp's own origin.

1. The header button (`components/layout/session-button.tsx`) calls
   `useSession().signIn()`. It opens the wallet picker if no wallet is
   connected.
2. `services/auth/sign-in.ts` asks `POST /auth/challenge` for a challenge
   transaction, has the wallet sign it with the `networkPassphrase` the
   challenge names (`services/wallet/wallet-signer.ts`), and sends it to
   `POST /auth/verify`. The challenge is never submitted to the network.
3. The backend sets the cookie. `SessionProvider` reads `GET /auth/me` on
   load, so the session survives reloads until the cookie expires.
4. Signing out calls `POST /auth/logout` and disconnects the wallet.

`useSession()` returns:

| Field                  | Meaning                                                            |
| ---------------------- | ------------------------------------------------------------------ |
| `status`               | `'loading'`, `'signed-out'` or `'signed-in'`                       |
| `walletAddress`        | The signed-in wallet, or `null`                                    |
| `profile`              | Its backend profile, or `null`                                     |
| `isSigningIn`, `error` | Progress of the last sign-in, and why it failed (declined, 401...) |
| `signIn()`             | Connect if needed, sign the challenge, verify                      |
| `signOut()`            | Clear the cookie and disconnect the wallet                         |
| `refresh()`            | Re-read `GET /auth/me`                                             |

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

With sample data and no wallet connected, the screens act as the sample
"you" (`useViewerAddress`), and say so on the page.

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

Forms check as you type: errors show under the field (`aria-invalid`,
`aria-describedby`, `role="alert"`) and the submit button stays disabled
until the form is valid. This covers the create form, the invite box and the
"Have an invite?" box. A circle address in the URL (`/groups/:address`,
`/groups/:address/join`) is checked before any API call; an invalid one shows
"That link doesn't point to a circle".

Strkeys are checked by `lib/stellar/address.ts` (base32, version byte and
CRC16), so the webapp needs neither zod nor the Stellar SDK for this.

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

## End-to-end tests

Playwright runs every spec in three projects:

| Project   | Viewport | Navigation               |
| --------- | -------- | ------------------------ |
| `desktop` | 1280×800 | Top nav                  |
| `tablet`  | 820×1180 | Top nav (touch enabled)  |
| `mobile`  | 390×844  | Bottom tab bar (Pixel 7) |

`e2e/layout.spec.ts` checks every route at each width: the header stays at the
top after scrolling, nothing scrolls sideways, and the right navigation shows.
It also checks the wallet button, the contribute sheet, the join flow and the
create form. Requests to other hosts are blocked, so no wallet extension or
network access is needed.

```bash
pnpm exec playwright install chromium   # once
pnpm e2e                                # all projects
pnpm e2e --project=tablet               # one width
```

## Routes

| Route               | Screen                                                       |
| ------------------- | ------------------------------------------------------------ |
| `/`                 | Landing                                                      |
| `/groups`           | My circles dashboard                                         |
| `/groups/new`       | Create a circle (needs sign-in)                              |
| `/groups/[id]`      | Circle detail: rotation, actions, members, invites, activity |
| `/groups/[id]/join` | Join a circle (the invite link)                              |
| `/activity`         | Activity across your circles                                 |
| `/profile`          | Wallet, circles and on-chain record (needs sign-in)          |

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
(Settings → Environment Variables) or with `vercel env add`. Leave
`NEXT_PUBLIC_DATA_SOURCE` unset (`mock`) until the backend API is live.
