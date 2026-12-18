# Susu webapp

The Next.js frontend for Susu: create or join a savings circle, contribute each
cycle, and watch the rotation move forward. See the [root README](../README.md)
for the project overview.

## Status

A UI scaffold generated with v0. Every screen runs on sample data in
`components/susu/shared.tsx`. Wallet connection, the backend API and contract
calls are not wired in yet.

## Requirements

- Node 22 (see the root [`.nvmrc`](../.nvmrc))
- pnpm, at the exact version in the `packageManager` field of
  [`package.json`](package.json). If your corepack is too old to fetch it, run
  `npm install -g pnpm@<that version>`.

## Run locally

```bash
cd webapp
pnpm install
pnpm dev
```

Opens at http://localhost:3000.

## Scripts

| Command          | What it does                                                                                                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`       | Start the dev server                                                                                                       |
| `pnpm build`     | Production build                                                                                                           |
| `pnpm start`     | Serve the production build                                                                                                 |
| `pnpm typecheck` | Run the TypeScript compiler without emitting files. CI runs this because `next.config.mjs` skips type errors during build. |

## Routes

| Route               | Screen                                                |
| ------------------- | ----------------------------------------------------- |
| `/`                 | Landing                                               |
| `/groups`           | My circles dashboard                                  |
| `/groups/new`       | Create a circle                                       |
| `/groups/[id]`      | Circle detail: rotation wheel, contribution, activity |
| `/groups/[id]/join` | Join a circle                                         |
| `/profile`          | Wallet, circles and reputation                        |

## Project structure

```
app/                 Next.js App Router routes
components/susu/     Susu screens and shared UI (sample data lives here for now)
components/ui/       shadcn/ui primitives
lib/                 Utilities
public/              Icons and static images
```

## Deployment

Deployed on Vercel from this folder. Vercel detects pnpm from `pnpm-lock.yaml`,
which is the only lockfile in this app.
