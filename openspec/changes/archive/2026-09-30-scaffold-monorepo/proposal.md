# Proposal

## Why

The repository is documentation-only. `CLAUDE.md` describes an npm workspaces monorepo with
`apps/api`, `apps/web`, `packages/shared`, a Docker Compose Postgres, and a fixed set of root
scripts — none of which exist. Every command in `CLAUDE.md`'s *Commands* section currently fails,
so no other change can be built, run, or tested until this lands.

## What Changes

- Create the npm workspaces root: `apps/*` and `packages/*`, with `package.json` scripts for
  `dev`, `build`, `lint`, `test`, and `test:integration`, each runnable from the root and per
  workspace via `-w`. These are the exact script names `CLAUDE.md` promises.
- `apps/api`: a Nest application that boots and answers one unauthenticated health route. No
  domain modules, no Prisma service.
- `apps/web`: a Next.js App Router application whose `/` route server-renders a placeholder. No
  `/admin` route group, no `QueryClientProvider`.
- `packages/shared`: the `@calangos/shared` package, with a placeholder export and the
  build/types wiring that lets both apps import it.
- `apps/api/prisma/schema.prisma` with the generator and datasource blocks only — no models, no
  migration. `DATABASE_URL` reaches it through `ConfigService`, not `process.env`.
- `docker-compose.yml` pinning `postgres:16` on `localhost:5432`, with a named volume.
- Tailwind wired into `apps/web` with theme tokens and a `cn()` helper, so the styling rules in
  `CLAUDE.md` have somewhere to land and `npx shadcn@latest add` works later. No shadcn/ui
  component is vendored by this change.
- Shared `tsconfig.base.json`, ESLint and Prettier configuration at the root, and Vitest
  configured in both apps — inherited, not duplicated per workspace.
- `.env.example` documenting `DATABASE_URL`.

**Assumption recorded:** the web app proxies `/api/*` to the API through a Next.js `rewrite`, so
local development shares an origin the way production will. This keeps the auth cookie
first-party from day one and avoids a later rework once auth exists.

## Capabilities

### New Capabilities

- `workspace-toolchain`: the build, dev, test and database contract of the monorepo — the root
  script surface, the shared types package both apps import from, and the pinned local Postgres.

### Modified Capabilities

None. No spec exists yet, and no existing requirement is changing.

## Impact

**New files.** Root `package.json`, `tsconfig.base.json`, ESLint/Prettier config,
`.gitignore`, `.env.example`, `docker-compose.yml`, `scripts/dev.mjs`; `apps/api/**`,
`apps/web/**`, `packages/shared/**`.

**No existing code is modified** — the repository contains none.

**API surface.** One new unauthenticated route, `GET /api/public/health`, returning no product
data. Nothing is added under `/api/admin`, so the public/admin boundary is untouched and there is
no auth cookie behaviour to consider in this change.

**Dependencies.** Mostly packages already on the approved list in `CLAUDE.md` — Nest, Next,
React, Prisma, `class-validator`/`class-transformer`, Tailwind, `clsx`, `tailwind-merge`,
Vitest, ESLint, Prettier, TypeScript. `@tanstack/react-query` is deliberately **not** installed,
because the admin route group it serves does not exist.

Implementation surfaced eight packages the approved table does not cover but the scaffold cannot
run without. Each was agreed with the user before being installed, and each is added to the
table in `CLAUDE.md` rather than left as a silent exception:

| Package | Why it is unavoidable |
|---|---|
| `typescript-eslint` | ESLint cannot parse TypeScript without a parser; `npm run lint` is meaningless otherwise |
| `@eslint/js` | Holds ESLint's own recommended rule set, which the flat config composes |
| `@nestjs/cli` | Provides `nest build` and `nest start --watch`; the table has no Nest build tooling |
| `@tailwindcss/postcss`, `postcss` | Tailwind's Next.js integration; `tailwindcss` alone is not wired into the build |
| `@types/node`, `@types/react`, `@types/react-dom` | Ambient type declarations; `tsc` and `next build` fail without them |

Two version pins are deliberate rather than "latest", both recorded here because they will look
like staleness to a future reader:

- **TypeScript 5.9.3, not 7.x.** npm's `latest` tag for TypeScript is now `7.0.2`, but
  `typescript-eslint@8` declares `typescript >=4.8.4 <6.1.0`. Installing 7.x silently breaks
  `npm run lint`.
- **Prisma 7.x, not 8.x.** npm's `latest` for Prisma is `8.0.0-rc.19`, a release candidate. A
  fresh scaffold should not be built on an RC.

**Production.** No effect. The Cloud Run split, the Cloud SQL connector, and the connection-pool
limits `CLAUDE.md` describes under *Deploy constraints* are deliberately deferred to the change
that first deploys.

## Non-goals

- No `Product` model, no migration, no seed data.
- No product endpoints under `/api/public` or `/api/admin` beyond the health route.
- No auth: no `argon2`, no `@nestjs/jwt`, no guard, no cookie, no `tokenVersion`.
- No `/admin` route group and no admin query layer.
- No CI configuration and no deployment configuration.
- No shadcn/ui components vendored — only the setup that makes vendoring them possible.
