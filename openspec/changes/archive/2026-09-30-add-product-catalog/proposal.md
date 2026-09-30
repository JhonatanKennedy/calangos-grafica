# Proposal

## Why

The repository has a verified skeleton and no product. `packages/shared` exports one type
(`HealthResponse`), `prisma/schema.prisma` declares a generator and a datasource but no models,
the database has no tables, and the application's only route is `GET /api/public/health`.

The project's stated job — an admin registering products, public visitors browsing the published
ones — therefore has no representation in code at all, and no change after this one can be
written without inventing the `Product` domain first.

## What Changes

- Adds the `Product` domain type to `packages/shared`, so the API and the web app cannot drift
  on the shape of a product.
- Adds the **first Prisma model**, `Product`, plus its first migration. Until now the schema has
  been datasource-only.
- Adds a `products` module under `apps/api/src/modules/`, split across controller, service and
  repository. This is the first module in the repo with a real repository.
- Adds a seed script so the catalog has something to render before any admin exists.
- Renders the catalog in `apps/web`: a list page and a product detail page, both Server
  Components fetching on the server.

### Endpoints

| Endpoint | Surface | Auth |
|---|---|---|
| `GET /api/public/products` | `/api/public` | unauthenticated |
| `GET /api/public/products/:id` | `/api/public` | unauthenticated |

**No route is added under `/api/admin`.** That prefix stays empty, exactly as it is now, and the
requirement that says so survives into the modified spec.

### Product fields and their public safety

Every field on `Product` is public-safe, which is why `GET /api/public/products` can return the
model directly rather than through a whitelist. Recorded per field, because the moment one is not
public-safe the response must become an explicit whitelist:

| Field | Meaning | Public-safe? |
|---|---|---|
| `id` | identifier | yes |
| `name` | display name | yes |
| `description` | display copy | yes |
| `price` | stored price, never computed | yes |
| `photoUrl` | product photo | yes |
| `quantity` | stock count | yes |
| `category` | free-text category label | yes |
| `published` | whether the admin has published it | yes, but **not returned** — see below |
| `createdAt` / `updatedAt` | timestamps | yes, but **not returned** |

`published` is not returned because it would be a constant `true` in every response: the only
products the public surface can return are published ones. It is a filter, not data.

### Dependency

Prisma 7 will not construct a `PrismaClient` without a driver adapter, so this change needs one
package that `CLAUDE.md`'s approved table does not cover:

- **`@prisma/adapter-pg`** — the Postgres driver adapter Prisma 7 requires. It has no
  dependency-free substitute: it is the only supported way to connect Prisma 7 to Postgres.

It belongs in the `apps/api` row of the approved table.

**`pg` is deliberately not added.** The proposal originally listed it as the adapter's peer; that
is wrong for `@prisma/adapter-pg@7.10.0`, which declares `pg` and `@types/pg` as its own direct
dependencies, so both are already in the tree. Declaring `pg` ourselves would be a phantom
dependency — code that imports it directly would break the day the adapter stops depending on
it — and nothing here needs to import it directly: `CREATE DATABASE` and every other statement
the integration setup runs go through Prisma and the adapter, which was verified against a real
database before this was written.

## Capabilities

### New Capabilities

- `product-catalog`: the public, unauthenticated product catalog — which products are visible,
  which fields a product exposes, and how a visitor retrieves one.

### Modified Capabilities

- `workspace-toolchain`: the requirement **"The unauthenticated surface is explicit"** currently
  states that the change exposes *exactly one* API route and that the body of the health route
  contains no product fields. That is no longer true once a product route exists, so the
  requirement is rewritten to name the public routes that are allowed and to keep the second
  half of the guarantee — that nothing under `/api/admin` is reachable.

## Impact

- **`packages/shared`** — gains `Product` and the response types for the two endpoints. Still
  zero runtime dependencies; a type alone adds no behaviour.
- **`apps/api`** — first Prisma model, first migration, first repository, first service, first
  DTO. Adds the Postgres driver adapter.
- **`apps/api/prisma`** — `schema.prisma` stops being datasource-only; adds `migrations/` and a
  seed script.
- **`apps/web`** — `/` becomes the catalog list; adds `/produtos/:id`. Public JS is unchanged in
  kind: both are Server Components and neither adds `'use client'`.
- **Database** — the first table. `docker compose up -d` plus a migration is now required before
  the catalog renders anything.
- **`CLAUDE.md`** — the approved-dependency table gains `@prisma/adapter-pg`, and the Prisma 7
  paragraph stops saying that nothing builds a `PrismaClient` yet.

## Non-goals

- **No admin.** No login, no auth guard, no JWT cookie, no `argon2`, no `/admin` route group, no
  `@tanstack/react-query`, no `QueryClientProvider`. `/api/admin` stays empty and unguarded
  because it stays empty.
- **No writes.** Both endpoints are `GET`. Nothing in this change creates, updates or deletes a
  product; the seed script is the only writer, and it is run by hand.
- **No publish workflow.** `published` is a column the seed sets. The admin action of toggling
  it, and the revalidation that should follow it, arrive with the admin change. The catalog
  revalidates on a timer in the meantime.
- **No category page or entity.** Category is a column and an optional filter on the list
  endpoint. There is no `/categoria/:slug` route and no `Category` table.
- **No search, sort, or pagination.** The list returns published products ordered by name. The
  catalog is small enough that adding these now would be guessing at requirements.
- **No image upload.** `photoUrl` holds a URL that the seed supplies. Storage and upload are not
  part of this change.
- **No pricing logic.** `price` is stored and displayed. It is never computed, discounted, or
  derived.
