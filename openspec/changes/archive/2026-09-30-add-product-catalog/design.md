# Design

## Context

See `proposal.md` → *Why*. The constraints that shape this approach:

- This is the first change with a model, a query, a repository, a service, a DTO and a writer.
  The scaffold verified that the boundaries *hold*; this change is the first that puts weight on
  them, so most of the decisions below are about which layer a piece of behaviour belongs to.
- `docs/standards/backend.md` already contains this module's layout and a `findPublicById`
  worked example, so the module shape is largely predetermined. Departing from it would need a
  reason, and there is none.
- `CLAUDE.md`'s approved dependency table is closed, and Prisma 7 will not construct a
  `PrismaClient` without a driver adapter — the cost the archived `scaffold-monorepo` design
  recorded in its D6 and deliberately deferred. This change pays it, with one package:
  `@prisma/adapter-pg`. The `pg` driver it needs is a direct dependency of that adapter, so it
  arrives with it and is not declared here (see the proposal's *Dependency* section).
- The scaffold's integration tier boots the real application and flagged in its D10 that the
  **first module injecting by type must settle how decorator metadata reaches the test
  transform**. This is that module. It is settled in D10 below rather than rediscovered.
- The scaffold left one open question explicitly for this change: whether the integration tier
  gets its own database. That is settled in D8.

## Goals / Non-Goals

**Goals:**

- The public shape of a product is enforced by code that a test executes, not by a convention a
  reader has to remember. A field added to the model later cannot reach the public surface by
  default.
- Controller, service and repository each hold their own job and each have a test at the tier
  that matches their nature — a pure-function test for the mapper, a fake-collaborator test for
  the service, a real-database test for the repository and the routes.
- `npm run build` still needs neither a running API nor a running Postgres, exactly as it does
  today.

**Non-Goals:**

- No caching or revalidation configuration beyond what a server-rendered page already gets (D9).
- No connection pooling, Cloud SQL connector, or `connection_limit`. The adapter in D5 is the
  seam those land behind; the deploy change owns them.
- No second domain module, and no query anywhere outside `products.repository.ts`.
- No new test harness. The integration tier boots the real application, as the scaffold
  established, and `@nestjs/testing` stays out.

## Decisions

### D1. `Product` in `packages/shared` is the contract, not the storage row

`packages/shared` exports `Product` carrying exactly the seven public fields. Inside the API,
Prisma's generated model is aliased `ProductRow`, so the collision is resolved in favour of the
contract holding the domain name and the implementation detail holding the qualified one.

*Alternative rejected:* exporting the full model, `published` and timestamps included. The web
app would then hold a type describing data it must never receive, and the whitelist would have
nothing to be a whitelist *against* — the boundary would be asserted in a comment instead of in
the types.

### D2. The whitelist is a pure mapping function, not a Prisma `select`

`product.mapper.ts` exports `toPublicProduct(row: ProductRow): Product`, which names all seven
fields explicitly. Its unit test asserts the returned key set, so the guarantee is executed on
every test run rather than recorded in prose.

`CLAUDE.md` is explicit that this must not be "a `select` to a query and trusting future edits to
preserve it". A mapper inverts the failure mode: a new column on the model is invisible to the
public surface until someone adds it to one function that has a test watching it.

*Alternative rejected:* `select: { id: true, name: true, … }` in the repository. Smaller, and it
fails open — the next product field added to the model silently widens the public response unless
every future edit remembers the select exists. That is precisely the failure `CLAUDE.md` names.

### D3. `price` is `Decimal(10, 2)` and crosses the boundary as a `toFixed(2)` string

The model stores `Decimal @db.Decimal(10, 2)`. JSON has no decimal type, so the mapper returns
`.toFixed(2)`, giving `"12.50"` rather than Prisma's `"12.5"` — a stable, character-for-character
comparable value that two requests cannot disagree about.

*Alternative rejected:* integer cents (`priceCents Int`). Also exact and JSON-safe, but it moves
the decimal point into every read and write site and leaves the database no longer storing money
as money. `Decimal` is what Prisma supports natively and what the stored value actually is.

### D4. Category is a required free-text column, and the filter is an exact match

`category String` with `@@index([published, category, name])`, which covers both list queries —
unfiltered and filtered — since both order by `name` over published rows.

*Alternative rejected:* a `Category` table with a foreign key. The proposal puts a category page
and entity out of scope, and modelling it now would have to guess whether categories nest, which
is a schema decision made cheaper later than wrong now.

### D5. `PrismaService` lives at `apps/api/src/prisma/`, not inside a domain module

It holds a connection, not a query. The layering diagram puts Prisma *below* the repository, and
it is not a repository, a service or a controller. `PrismaModule` is `@Global()`, matching
`AppConfigModule`'s precedent, so no feature module re-imports it to reach a repository.

The class extends `PrismaClient`, reads `DATABASE_URL` through `ConfigService` (never
`process.env`), constructs `new PrismaPg({ connectionString })`, and connects on
`onModuleInit` / disconnects on `onModuleDestroy`. The adapter line is the single place the
Cloud SQL connector replaces later.

### D6. The repository owns the predicates; the service owns the rule

The repository exposes `findPublished()`, `findPublishedByCategory(category)` and
`findPublishedById(id)`. Each carries `published: true` in its `where`, and the list queries
carry the `orderBy` — query shape, which is the repository's job. The id lookup uses `findFirst`
rather than `findUnique` plus a check, so an unpublished product is not merely rejected
afterwards but excluded by the query, and the query layer cannot answer differently.

The service chooses which query to call and is the only place `NotFoundException` is thrown. The
controller never sees Prisma; the repository never decides what a missing row means.

*Alternative rejected:* an `isPublished` branch in the service over an unfiltered repository. It
puts a data-shape concern in the orchestration layer and reads a row the public surface has no
business loading.

### D7. Validation is a global `ValidationPipe`, registered in `configureApp`

`configureApp` gains `useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted:
true, transform: true }))`. It goes there, not in `main.ts`, so the integration tests exercise
the same pipe the server does — the reason `configureApp` exists.

`ListProductsQueryDto` carries `@IsOptional() @IsString() @Length(1, 60) category?: string`, and
the id parameter uses `ParseUUIDPipe`. Both are the standards doc's "validation belongs at the
edge", which is what lets the service trust its input instead of re-checking it. The `400` on a
malformed identifier falls out of the pipe rather than out of a hand-written check.

### D8. The integration tier gains a real database, and creates it itself

`vitest.integration.config.mts` gains a `globalSetup` that:

1. refuses to run if the database named in `TEST_DATABASE_URL` does not end in `_test` — the
   suites truncate tables, and pointing that at the development database would delete a
   developer's rows;
2. creates the test database if it does not exist, by pointing a `PrismaClient` built on
   `PrismaPg` at the instance's maintenance `postgres` database and running `CREATE DATABASE`;
3. runs `prisma migrate deploy` against `TEST_DATABASE_URL`.

Step 2 goes through Prisma rather than through a direct `pg` client, which is what keeps `pg`
out of the approved table (proposal → *Dependency*). `CREATE DATABASE` was run this way against
the Compose instance before this decision was written, rather than assumed to work: Prisma does
not wrap a parameterless raw statement in a transaction, which is the one way this could have
failed.

Migrating the test database is only half of it. The application reads its connection string
from `DATABASE_URL` through `ConfigService`, so the config also sets
`env: { DATABASE_URL: TEST_DATABASE_URL }` for the test run. Without it the suites would query
the development database and truncate *it* — the exact failure step 1's refusal exists to
prevent, and step 1 would not have prevented it, because it only guards the database
`TEST_DATABASE_URL` names. Found during apply while writing the repository's integration test;
`products.repository.spec.ts` now asserts `current_database()` ends in `_test`, so the property
is checked on every run rather than depending on a reader tracing which variable wins.

The same config sets `fileParallelism: false`. Suites in this tier share one real database, and
each product suite clears the table before every test — so two of them running at once clear it
out from under each other. That surfaced during apply as a product inserted by one suite
appearing in another's results, which is `FIRST`'s *Independent* failing rather than a slow
test. Serialising the tier costs seconds, on the tier whose premise is that it is slower than a
unit test.

This settles the open question the scaffold left for this change. `npm run test:integration`
stays a single command given only Docker and a `.env` — which is what the `workspace-toolchain`
spec's "Integration tests are reachable" scenario requires.

*Alternative rejected:* an init script in `/docker-entrypoint-initdb.d`. It runs only when the
volume is first created, so every existing checkout would have to run `docker compose down -v`
first — discarding the developer's data to create an empty database.

*Alternative rejected:* a second Compose service on another port, which the scaffold's open
question floated. A whole container to hold a database the development instance already runs.
Adding it later is a Compose edit and a port in `.env`; nothing in this change prevents it.

*Consequence:* product suites truncate the `products` table before each test. That is legitimate
here precisely because the database is not the development one, and it is what makes
"the list returns every published product" an assertion rather than a subset check.

### D9. Catalog pages are server-rendered on demand, through the rewrite

Both pages fetch through their own origin using `headers()`, exactly as the health page does. The
`/api/:path*` rewrite therefore stays the single definition of where the API lives, and no source
file outside `next.config.ts` names the API's origin. This also keeps the development topology
(the browser's path) and the server-rendering topology (the server's path) identical, which is
the point the scaffold's D7 was making.

The cost is that `headers()` opts the route out of prerendering, so the catalog renders per
request and `npm run build` still needs neither the API nor Postgres.

*Alternative rejected:* fetching `${API_ORIGIN}/api/public/products` absolutely so the page could
carry `revalidate`. It would make `next build` depend on a running API and a migrated database,
and it fails open — with a resilient catch, a build with no API would bake an *empty* catalog
into the output and serve it until the window expired. It also puts the API's location in a
second place, which is what the rewrite exists to prevent.

*ISR is deferred with its trigger named:* on-demand revalidation is only meaningful against a
publish action, and no publish action exists yet. `lib/catalog.ts` is the single place the fetch
is written, so the change that adds the admin adds revalidation there.

*Refinement during apply:* resolving the origin from `headers()` moves out of `app/page.tsx` and
into `lib/request-origin.ts`, which both the catalog fetchers and the existing health fetch use.
It is a small addition this decision did not name, and it earns its place by keeping
`lib/catalog.ts` free of `next/headers` — the fetchers take the origin as an argument, so they
stay ordinary functions the unit suite can call with a stubbed `fetch` instead of needing a
request context to exist.

### D10. Decorator metadata needs no vitest configuration — verified, not assumed

Vitest 5 transforms with Vite's oxc pipeline rather than with `tsc`, and Nest resolves type-based
constructor injection from `design:paramtypes`, which exists only if the transform emits
decorator metadata. The scaffold's D10 flagged this as the open question the first module
injecting by type would have to answer, and this is that module.

The answer is that the default pipeline already emits it: Vite auto-discovers
`apps/api/tsconfig.json`, which sets `experimentalDecorators` and `emitDecoratorMetadata`, and
oxc honours both. The integration suite was run with `PrismaService` injecting `ConfigService` by
type and booted the application with no configuration change — 7 tests, no unresolved-dependency
error.

So no `oxc.decorator` block is added to either vitest config. Writing one anyway would be
configuration that does nothing, which is worse than none: the next reader would have to work out
whether removing it is safe. The mechanism is instead *recorded* in
`vitest.integration.config.mts`, because it now depends on a tsconfig setting whose removal fails
nothing until the app is booted — the one place a reader would not look.

*Repair, if a future Vitest stops auto-discovering the tsconfig:* `oxc: { decorator: { legacy:
true, emitDecoratorMetadata: true } }` in that config. Dependency-free, and the oxc typings
confirm `legacy` is a prerequisite for the metadata option. Explicit `@Inject()` tokens on each
constructor are the second resort, and they cost nothing but a token per parameter.

*Alternatives rejected:* `unplugin-swc` and `@nestjs/testing`. Both sit outside the approved
table, and both would add a dependency to solve what turned out to be a non-problem.

### D11. The seed is `prisma/seed.mjs`, wired through `migrations.seed`

Prisma 7 moved the seed hook out of `package.json` and into `prisma.config.ts`, where
`migrations.seed` takes the command to run. Verified against the installed typings rather than
assumed.

The script is plain `node`: it loads the root `.env` with `process.loadEnvFile`, constructs
`PrismaClient` with the `PrismaPg` adapter, and upserts a handful of products by fixed UUID.
Fixed ids and `upsert` make it idempotent and re-runnable, and give the catalog stable rows to
render.

*Found during apply:* those fixed ids have to be valid UUIDs as `ParseUUIDPipe` defines them,
which is stricter than the `uuid` column — Postgres stores a fourth group beginning with any hex
digit, while the pipe requires the RFC 4122 variant marker (`8`, `9`, `a` or `b`). Four of the
seven ids were written without it. They inserted without complaint and then answered `400` on
`GET /api/public/products/:id`, so half the catalogue was unreachable by identifier with nothing
in the database to explain it. Corrected, and the constraint is now written where the next
person adds a product, because the failure is silent in exactly the place a reader would look.

It reads `process.env`/the env file directly. That is not a violation of "never read `process.env`
in a service": this is a build-time script, not a service, and it runs outside the Nest container.

*Cost accepted:* the adapter construction is two lines duplicated between this script and
`PrismaService`. Sharing it would mean a TypeScript runner, which is a dependency, to share two
lines.

### D12. Web-side logic is pure functions in `lib/`; components stay presentational

- `lib/catalog.ts` — the two paths, `parseProduct` / `parseProductList` (`unknown` → `Product`),
  and the two server-side fetchers. `response.json()` is `any`, so payloads are narrowed rather
  than asserted, and a malformed body throws instead of rendering `undefined` into the page.
- `lib/product-status.ts` — `stockLevel(quantity)` returning `'out' | 'low' | 'in'` around the
  standards doc's threshold.
- `lib/format-price.ts` — `formatPrice(price: string)`, the one place the decimal string becomes
  a pt-BR currency string.

`ProductCard/` holds `index.tsx` plus `ProductImage.tsx`, `PriceTag.tsx` and `StockBadge.tsx`,
none of which is used outside that folder yet. The card receives the formatted price and the
stock level as props, so it decides nothing — which is what lets the same card be reused by the
admin panel later without moving a rule out of a component at that point.

**Where each piece of new backend code lives:**

| File | Layer |
|---|---|
| `apps/api/src/prisma/prisma.service.ts` | Infrastructure — the connection below the repository |
| `apps/api/src/prisma/prisma.module.ts` | Module wiring, global |
| `apps/api/src/modules/products/products.controller.ts` | Controller — HTTP shape only, no Prisma |
| `apps/api/src/modules/products/dto/list-products-query.dto.ts` | DTO — the API contract for the one query parameter |
| `apps/api/src/modules/products/products.service.ts` | Service — orchestration, and the only place the not-found rule lives |
| `apps/api/src/modules/products/products.repository.ts` | Repository — every Prisma query, and nothing else |
| `apps/api/src/modules/products/product.mapper.ts` | Pure function — the public field whitelist |
| `apps/api/src/modules/products/products.module.ts` | Module wiring |
| `apps/api/src/bootstrap.ts` | Bootstrap — the global `ValidationPipe` |

**Boundary note.** This change adds two routes, both under `/api/public`, and adds none under
`/api/admin`; that prefix stays empty, so `404` remains the correct response there and stays
correct until a guard exists to protect a real route. The auth cookie is therefore not involved:
no route reads one, no route sets one, and `Path=/api/admin` means the cookie would not be sent to
either catalog route even once it exists. The substantive boundary move is D2: the public
response becomes an explicit whitelist *before* a non-public field exists, rather than after —
which is the order `CLAUDE.md` asks for and the opposite of the order that usually happens.

## Risks / Trade-offs

- **The catalog renders per request (D9).** → Each visitor's request reaches the API; at this
  catalogue's size that is not a cost worth a cache. The fetch helper is one function, so ISR
  remains a one-place change when the publish action exists to trigger it.
- **A catalog page whose fetch fails throws.** → The failure surfaces as Next's error page rather
  than as an empty catalogue. The health page already behaves this way and that behaviour was
  deliberate — a silently empty catalogue is harder to notice than a broken page. No `error.tsx`
  is added, because no standard covers one and inventing the pattern here would set it by
  accident.
- **`PrismaService` connects on boot, so the existing health integration test now needs
  Postgres.** → Accepted: the tier is documented as "real Postgres, migrated", and the scaffold
  noted the same expectation. It is a cost of the tier becoming real, and it lands with D8's
  `globalSetup`, which is also what makes the command work in one step.
- **Type-based injection depends on decorator metadata, which the test transform emits only
  because it auto-discovers the workspace tsconfig** (D10). → Verified during apply by booting
  the application with an injecting provider rather than assumed, and the dependence is now
  written down in `vitest.integration.config.mts`. The repair, if a future Vitest stops
  auto-discovering, is one config key and no dependency.
- **`prisma generate` was not wired into the API's build**, even though the archived scaffold
  design said it would be — invisible until this change, because nothing imported
  `@prisma/client` before. The generator's config also resolves `DATABASE_URL` eagerly, so
  generation failed without a `.env`, which would have broken `npm run build` on a fresh
  checkout. → Found and fixed during apply; the API's `build`, `dev` and `test:integration` now
  generate first, and `prisma.config.ts` falls back to a URL on the reserved `.invalid` TLD so
  that generation works unconfigured while a connecting command still fails unmistakably.
- **The whitelist holds only as long as the mapper is the only producer of a public product.** →
  Its unit test pins the key set, and the integration tests assert the same key set over the wire.
  A second producer would fail the second assertion, which is the one that would be noticed.
- **Decimal serialization could drift if `.toFixed(2)` is dropped.** → The spec scenario pins
  `"12.50"` character for character, and the integration test asserts it.
- **`TEST_DATABASE_URL` pointed at the development database would delete the developer's rows**
  (D8). → `globalSetup` refuses any database whose name does not end in `_test`, before migrating
  or truncating anything.
- **Connection pooling is unaddressed.** Cloud Run scales to zero and opens many connections
  while Cloud SQL caps them — `CLAUDE.md` calls this the way this exact stack falls over in
  production. → Out of scope here, as it is for every change until the deploy change. The
  adapter in D5 is the seam: the Cloud SQL connector and an explicit `connection_limit` replace
  one line and one connection string.

## Migration Plan

Additive, apart from two deliberate replacements in the web app (`/` stops showing the health
placeholder) and one in the integration tier (it now needs a database).

**Rollout:**

1. `docker compose up -d`
2. `npm exec -w apps/api -- prisma migrate dev --name add_product` — creates the table
3. `npm exec -w apps/api -- prisma db seed` — creates the rows the catalogue renders
4. `npm run dev` — the catalogue answers

Order matters for the deploy: the migration ships before the API release that queries the table.
The reverse order would serve 500s from a route whose table does not exist yet. A Prisma
deploy-time migration on Cloud Run is its own decision and is not made here.

**Rollback:** revert the commit. The API returns to having no product route, and `products`
becomes an unreferenced table. Removing the data means a follow-up migration that drops it —
Prisma has no down migrations, which is worth stating rather than discovering.

## Open Questions

- **On-demand revalidation.** How the web app learns that an admin published a product —
  `revalidatePath`, a tag, or a route handler the admin calls. Safely deferrable: the specs say
  nothing about caching, the pages are server-rendered on demand (D9), and nothing currently
  depends on the answer. It is also the question that decides whether D9's origin decision is
  revisited, which is why it is written down rather than left implicit.
- **Currency.** `formatPrice` assumes `BRL`, which follows from pt-BR being the UI language. It
  is one constant in one pure function with its own test, so the answer can change without
  touching a component.
