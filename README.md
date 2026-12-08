# Camp Fearless portal

The staff portal for Mavuno Camp Fearless. Staff use it to set up a camp edition, register walk-ins, issue waivers, verify M-Pesa payments, check campers in and out, and print reports. It runs in two modes: with the Supabase variables set it is the live system (staff sign in with real accounts and every screen reads and writes the database), and without them it runs on sample data with a demo sign-in, so it can be tried without touching real records.

The public side (the welcome page and the MYF, MYA and facilitator registration pages) lives in `apps/welcome`.

## What is in it

| Screen | What it does |
|---|---|
| Dashboard | Live numbers, check-in lookup and the camp roster for the open edition (refreshes itself, at most one full download a minute) |
| Camp setup | Editions, each camp's dates and fees, the registration window, the welcome page content |
| Registration | Walk-in registration, up to ten campers on one M-Pesa code |
| Discounts | Discount codes for campers by campus and for facilitators, and the list of discounted campers |
| Payments | Verify M-Pesa payments by hand (camper and facilitator fees) |
| Tribes | Camper groups per camp (name and colour), automatic and by-hand placement, and the tag to hand out at check-in |
| Reports | Campers, facilitators and the registration trend, with filters, print and export (Excel, CSV, PDF) |
| Users and roles, Campuses and networks | Who can sign in and what they can do; the campus and network lists |
| Audit log | Every change and every sensitive view, filterable |
| Account | The signed-in person's profile, photo and password |
| System health | Super admin only: live checks of the site key, the public site and the portal's own settings, and the Backups card (download a complete backup, Back up now, the automatic weekly backup) |

## Getting started

You need Node 20 or newer and pnpm 12.3.4. The exact version is set by `packageManager` in `package.json`; with Corepack (`corepack enable`) it is picked up automatically.

```bash
pnpm install
pnpm dev
```

Open http://localhost:3000. Without the Supabase variables the portal opens in demo mode: any sample staff email with any password signs in from the login page, and screens that would show real records say "Sample data, not saved".

| Command | What it does |
|---|---|
| `pnpm dev` | Start the development server |
| `pnpm build` | Production build (`next build`) |
| `pnpm cf:build` | Production build for Cloudflare (what the deploy runs) |
| `pnpm test` | Run the unit tests (Vitest) |

## How it is organised

```
app/          Routes (one folder per screen) and global styles
components/   Screen components and shared building blocks
ui/           shadcn/ui primitives (radix-rhea style)
lib/          Data, rules and helpers: records, camp data, editions, validation, permissions, database calls and how data is loaded
tests/        Tests for the rules in lib/ and for the screens' main flows
docs/         Backend hand-off and design documents
public/       Images, logo and icons
worker.ts     The Cloudflare Worker: OpenNext plus the weekly backup schedule
```

Everything the screens show comes from one place per fact (`lib/records.ts`, `lib/camp-data.ts`, `lib/editions.ts`, `lib/staff.ts`, `lib/campuses.ts`). With the database connected these lists start empty and are filled after sign-in (`lib/hydrate.ts`); the dashboard keeps its own roster up to date (`lib/use-live-roster.ts`). How and when data is downloaded is explained in `../../docs/claude-handover.md`, "How data loads and refreshes".

## Documents

- [`docs/design-rules.md`](docs/design-rules.md): the design system and the rules every screen follows.
- [`docs/backend-tables.md`](docs/backend-tables.md): the database tables and the rules they enforce.
- [`docs/api-endpoints.md`](docs/api-endpoints.md): the database functions each screen reads and saves through.
- [`../../docs/backup-and-restore.md`](../../docs/backup-and-restore.md): taking, finding and restoring a backup.
- [`../../docs/claude-handover.md`](../../docs/claude-handover.md): the project overview, what is done, and how data loads and refreshes.

## Connecting to Supabase

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (see `.env.example`) locally in `.env.local` and in the Cloudflare worker's build variables. With them the portal signs staff in through Supabase and every screen runs on live data; without them it runs on its sample data with the demo sign-in. Test in demo mode unless the task is about live data, so real records are never touched by accident. The database is set up from `../../supabase`.

## Deployment

The portal runs on Cloudflare Workers (through OpenNext) and deploys from the `master` branch on every push. In Cloudflare (Workers & Pages, `campfearless-portal`, Settings, Builds) the root directory is `apps/portal`, the build command is `pnpm install && pnpm cf:build` and the deploy command is `npx wrangler deploy`. The pnpm version comes from `packageManager` in `package.json`, so change it there, not in the build command. `pnpm-workspace.yaml` holds pnpm's own settings (`pmOnFail: ignore`, which build scripts may run, the release-age exclusions); keep it beside `package.json`. Dependencies are pinned to exact versions or `^` ranges, never `latest`.
