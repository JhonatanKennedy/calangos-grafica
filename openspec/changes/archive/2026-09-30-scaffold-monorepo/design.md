# Design

## Context

See `proposal.md` → *Why*. The constraints that shape this approach:

- `CLAUDE.md` fixes the topology: an npm workspaces monorepo of `apps/api` (Nest), `apps/web`
  (Next) and `packages/shared` (which declares no dependencies), Postgres in Compose pinned to
  the Cloud SQL major, and one public hostname in production so `/api/*` and the app share an
  origin and no CORS is needed.
- The approved dependency table is closed. Anything outside it needs agreement first. This
  change introduces nothing outside it.
- The repository contains no code, so every file here is additive and nothing needs migrating.
  That is unusual and worth stating: the value of this change is that the boundaries
  `CLAUDE.md` describes become structurally true *before* anything depends on them.

## Goals / Non-Goals

**Goals:**

- A clean checkout reaches a running API, a running web app and a running Postgres through
  `npm install`, `docker compose up -d`, `npm run dev` — nothing else.
- Every command in `CLAUDE.md`'s *Commands* section resolves and does what that section says.
- The public/admin boundary and the shared-origin topology hold from the first commit, so the
  auth change adds a guard to a boundary that already exists rather than establishing one.

**Non-Goals:**

- No build-caching or task-orchestration layer (Turborepo, Nx, pnpm). npm workspaces only.
- No published config workspace. Shared config is inherited by `extends`, not imported.
- No web test harness beyond Vitest configuration — there are no components to test yet.
- No production Dockerfiles or deploy configuration.

## Decisions

### D1. npm workspaces, no task runner

`CLAUDE.md` mandates npm workspaces. pnpm, Turborepo and Nx each add a dependency and a cache
layer to a three-package repo; the only ordering problem worth solving here is "build `shared`
before its consumers", which npm's own workspace ordering plus one explicit step covers.
Rejected on dependency discipline.

### D2. `@calangos/shared` compiles to `dist` and is consumed as a package

`packages/shared` builds to `dist/` with `main`, `types` and an `exports` map pointing at it.
Both apps import `@calangos/shared` as an ordinary package specifier.

*Alternative rejected:* a `paths` alias in each app's `tsconfig.json` reaching into
`packages/shared/src`. It avoids the build step, but it lets the web app compile against source
the API's published types never see, and it is precisely the "path alias reaching into another
workspace" the spec forbids. It also breaks as soon as an app is built by a bundler that does
not resolve tsconfig paths the same way.

*Consequence:* `npm run build` must build `shared` before its consumers. This is verified from a
clean checkout rather than assumed — see the Risks section.

### D3. Shared configuration is inherited by `extends`, not published as a workspace

`tsconfig.base.json` sits at the root with `strict`, target, and module resolution; ESLint and
Prettier config sit beside it. Workspaces extend them.

*Alternative rejected:* a `packages/tsconfig` workspace, the common monorepo pattern. It
contradicts `packages/shared`'s "no dependencies" constraint for no gain at this size.

### D4. The API mounts everything under a global `api` prefix, health included

`main.ts` calls `app.setGlobalPrefix('api')`, so the one route this change adds is
`GET /api/public/health`.

Two reasons, and the second is the load-bearing one:

1. `/api/public/*` is the documented unauthenticated surface, and the guard protecting
   `/api/admin/*` is applied by route prefix. A route living outside both prefixes would need
   special-casing when that guard lands, and that is how a boundary rots.
2. In production the API is reached through the path rule that sends `/api/*` to the API
   service. A conventional bare `/health` would be routed to the web app instead.

*Alternative rejected:* `/health` at the service root. It is the conventional choice precisely
because it assumes the service is reachable directly, which is not this deployment's topology.

This route is unauthenticated by design, returns no product data, and is the only route added.
No public field whitelist applies yet, because no product field is exposed yet.

### D5. The health module has a controller, and no service or repository

`apps/api/src/modules/health/` contains `health.module.ts` and `health.controller.ts`. The
controller returns a literal status payload.

Layering exists so orchestration and queries have a home. There is no state transition and no
query here, so a pass-through service and an empty repository would be two files that exist only
to satisfy a diagram. `CLAUDE.md` calls the service "intentionally thin ... keep it anyway,
because it is where the next real rule will land" — that rule lands in the products module, not
in health.

**Where each piece of new backend code lives:**

| File | Layer |
|---|---|
| `apps/api/src/main.ts` | Bootstrap — global prefix, port read through `ConfigService` |
| `apps/api/src/app.module.ts` | Module wiring |
| `apps/api/src/config/` | `ConfigModule` registration, so `DATABASE_URL` is read through `ConfigService` and never `process.env` |
| `apps/api/src/modules/health/health.controller.ts` | Controller — HTTP shape only |
| `apps/api/src/modules/health/health.module.ts` | Module |

**No repository and no Prisma service are created by this change**, and the controller imports
no Prisma. There is therefore no change to the public/admin boundary beyond adding the one
unauthenticated route named above, and no auth cookie behaviour to consider — nothing under
`/api/admin` exists yet, so `404` is the correct response there and stays correct until a guard
exists to protect a real route.

### D6. Prisma is initialised with a datasource and no models

`schema.prisma` carries the `generator client` and `datasource db` blocks. No models, no
migration, no `PrismaService`.

This pins the generator and connection shape, and it makes `npm run test:integration` a real
command against a real database immediately, so the integration tier is available the moment the
first query is written. Deferring it means the products change invents the entire database story
at once.

*Cost accepted:* there is nothing to migrate, so this change adds no database test. The
integration suite exists and runs, but everything in it is about the bootstrap.

**Prisma 7 moved the connection URL out of the schema.** `P1012` rejects `url = env(...)` inside
`datasource db`; the URL now lives in `prisma.config.ts`, and `schema.prisma` declares only
`provider`. The config file loads the root `.env` through Node's `process.loadEnvFile`, so
`DATABASE_URL` still reaches Prisma without a `dotenv` dependency and without `process.env`
being read in application code. This supersedes the task note about dropping `generate`: the CLI
accepted the model-less schema, so `generate` stays in the build.

*Deferred to the products change:* Prisma 7 requires a **driver adapter** to construct a
`PrismaClient` (`@prisma/adapter-pg` and its `pg` peer). Neither is in the approved dependency
table, so that change must ask for them explicitly. Nothing in this change builds a client, so
neither is installed here.

### D7. One origin in development, via a Next rewrite

`next.config.ts` rewrites `/api/:path*` to the API's origin. The web app therefore never needs a
preflight and never addresses the API by absolute URL.

*Alternative rejected:* `enableCors` on Nest plus `NEXT_PUBLIC_API_URL` in the web app. It works,
but it makes development a cross-origin environment that production is not, so a `SameSite` or
`Path` mistake in the future auth cookie would pass locally and fail only on deploy. The rewrite
costs one config entry and removes the divergence.

*Consequence:* the API needs no CORS configuration in any environment. That should stay true.

The placeholder home page server-renders the API's health response, fetched through this rewrite.
That is not decoration: it is the one thing in this change that makes the shared-origin
requirement and the shared-type requirement observable, in a single request, without a test
double. It is also the first place the "fetch public data on the server" rule applies, so the
pattern is set by example rather than by a rule someone reads later. It is expected to be
replaced by the catalog page.

### D8. Tailwind with tokens and dark mode from the start

Tailwind is configured with CSS-variable theme tokens and class-based dark mode, plus the `cn()`
helper (`clsx` + `tailwind-merge`). `components.json` is written so `npx shadcn@latest add`
works, but **no shadcn/ui component is vendored by this change**.

`CLAUDE.md` requires theme tokens, no hardcoded values, and every page working in light and dark.
Retrofitting tokens after components exist means rewriting every `className`. The Tailwind major
is pinned to whatever the shadcn/ui CLI currently targets rather than to the newest release,
because a mismatch there silently breaks every future `add`.

`class-variance-authority` and `lucide-react` are approved but **not** installed — they are
dependencies of shadcn components that do not exist yet.

### D9. `npm run dev` uses a local script, not a dependency

`npm run dev --workspaces` is not usable here: it runs scripts sequentially, and the API's dev
server never returns, so the web server would never start. `scripts/dev.mjs` spawns each app's
`dev` script instead, prefixes output, forwards `SIGINT`/`SIGTERM`, and exits non-zero when
either child dies.

*Alternatives rejected:* `concurrently` — a dependency outside the approved table, and
`CLAUDE.md` is explicit that "it made this one thing easier" is not sufficient reason. A shell
`&`/`wait` one-liner — no output prefixing, and fragile outside a POSIX shell.

The app list is data and the spawn loop is trivial, so the script stays small enough to read in
one sitting. It is the only new mechanism this change adds, which is why it is called out here.

### D10. The boundary is verified by booting the real application, with no new dependency

`apps/api/test/integration/` starts the actual Nest application on an ephemeral loopback port
and calls it with Node's built-in `fetch`.

The scenarios that matter — health answers `200` unauthenticated, and nothing under
`/api/admin` is reachable — are properties of the *bootstrap*, not of a method. A unit test that
called the controller method directly would still pass with the global prefix misspelled or the
module unwired. The conventional tool here is `supertest` plus `@nestjs/testing`; both sit
outside the approved table, and neither is needed when `@nestjs/core` (approved) can create the
app and `fetch` ships with Node.

*Cost:* it binds an ephemeral loopback port, which is exactly why it belongs in the integration
tier and not beside the source.

*Known limitation:* Vitest transpiles with esbuild, which does not emit `design:paramtypes`
decorator metadata, so constructor injection resolved by type will not work in tests.
`HealthController` takes no injected dependencies, so this change is unaffected — but **the first
module whose class injects by type must settle this** (`unplugin-swc`, `@nestjs/testing`, or
explicit `@Inject()` tokens) before its tests can boot the app the same way. Recording it here so
that change budgets for it rather than rediscovering it.

## Risks / Trade-offs

- **`prisma generate` against a schema with zero models.** → If the CLI refuses or emits a client
  that cannot be constructed, drop `generate` from this change's build step and keep the
  datasource-only schema; the products change adds the first model and the generate step
  together. Verified by running `npx prisma generate -w apps/api` during apply, not assumed.
- **Build ordering for `@calangos/shared` from a clean tree.** npm orders workspace scripts
  topologically for workspaces that declare the dependency, but this only ever fails from a
  clean checkout, which is the case nobody tests. → Verify by removing `packages/shared/dist`
  and each app's build output, then running `npm run build`. If ordering proves unreliable, add
  an explicit `prebuild` to each consumer.
- **`scripts/dev.mjs` signal handling.** A Ctrl-C that leaves an orphaned Next or Nest process
  holding a port undermines the one command a developer runs most. → Verify by hand: start it,
  interrupt it, confirm neither port is still bound.
- **Two ports is a local-only shape.** Development has :3000 (API) and :3001 (web) with a
  rewrite between them; production has one hostname and no rewrite. → The rewrite makes the
  request path identical, and the port difference stays invisible as long as every client call
  uses a relative `/api/*` URL. That is the rule to hold.
- **Tailwind pinned to shadcn's major rather than the latest.** → Deliberate, and revisited when
  the first component is actually vendored.
- **Vitest's esbuild transform does not emit decorator metadata** (D10), so an integration test
  cannot boot the app once a class injects by type. → Harmless for this change, which injects
  nothing. The products change is the first that hits it and must choose between `unplugin-swc`
  and explicit `@Inject()` tokens — that choice adds a dependency, so it needs agreement, and it
  is cheaper to make then than to guess now.

## Migration Plan

Additive only. There is no existing code to migrate and no data to preserve.

**Rollout:** land as a single change. A developer then runs `npm install`, `docker compose up -d`,
`npm run dev`.

**Rollback:** revert the commit. The only state created outside the repository is the Compose
volume, removed with `docker compose down -v`.

## Open Questions

- **Final production routing.** Whether it is GCLB path routing or Next.js `rewrites` is
  unresolved in `CLAUDE.md` and is deliberately not decided here. The local rewrite is compatible
  with either, but both require the API to stay reachable at `/api/*` on the public hostname —
  the assumption D4 rests on.
- **A dedicated test database.** Whether the integration tier gets its own Compose service
  (`TEST_DATABASE_URL` pointing at a second instance on another port) or reuses the development
  database. Safely deferrable: this change writes no integration tests, so nothing depends on
  the answer yet. The first change that writes one must settle it.
