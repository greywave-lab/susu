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
  is wired up: the header button opens the wallet picker and shows the
  connected address. On a desktop browser this talks to the Freighter/LOBSTR
  extension directly; on mobile, where there's no extension, set
  `NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID` (free at
  [cloud.reown.com](https://cloud.reown.com)) so it can deep-link into an
  already-installed wallet app over WalletConnect instead of sending the user
  to the wallet's download page.
- Contract writes (create, join, contribute, settle) have an interface and a
  mock implementation. The real one, using the connected wallet to sign and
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
       └─ hooks/        useMyCircles, useCircle, useMyActivity, useCircleActivity
            └─ components/providers/services-provider.tsx   injects the services
                 └─ services/   CirclesService, ActivityService, SusuContractService
                      ├─ Api*     read from the backend through lib/api
                      └─ Mock*    sample data and fake transactions
                           └─ lib/   api client, domain types, formatting, sample data
```

| Path                    | Contents                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/`                  | App Router routes. Each page renders one screen. `app/providers.tsx` mounts the client-side providers                                                                             |
| `components/layout/`    | App shell, top nav, bottom nav, and the nav item config                                                                                                                           |
| `components/susu/`      | Screens and Susu UI pieces (cards, activity feed, loading and error states)                                                                                                       |
| `components/providers/` | `ServicesProvider` and `useServices()`                                                                                                                                            |
| `components/ui/`        | shadcn/ui primitives                                                                                                                                                              |
| `hooks/`                | Data hooks over the services. Each returns `{ status, data, error }`                                                                                                              |
| `services/`             | Service interfaces with API and mock implementations. `services/index.ts` picks them from the environment                                                                         |
| `lib/api/`              | The HTTP client. It sends `credentials: 'include'` so the backend's httpOnly session cookie travels with every request. The webapp never stores tokens, including in localStorage |
| `lib/domain/`           | Types the UI works with                                                                                                                                                           |
| `lib/`                  | Formatting helpers and sample data                                                                                                                                                |
| `test/`                 | Test helpers, e.g. `renderWithServices`                                                                                                                                           |
| `e2e/`                  | Playwright specs                                                                                                                                                                  |

Backend response shapes are provisional until `feat/backend-groups-api`. Only
`services/circles/circle-dto.ts` and the `Api*` services change when they are
final.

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

| Route               | Screen                                                |
| ------------------- | ----------------------------------------------------- |
| `/`                 | Landing                                               |
| `/groups`           | My circles dashboard                                  |
| `/groups/new`       | Create a circle                                       |
| `/groups/[id]`      | Circle detail: rotation wheel, contribution, activity |
| `/groups/[id]/join` | Join a circle                                         |
| `/activity`         | Activity across your circles                          |
| `/profile`          | Wallet, circles and reputation                        |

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
