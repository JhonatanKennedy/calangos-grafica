# Proposal

## Why

The shop's catalog is read-only. Products reach the database only through `prisma db seed`, so
the first half of this application's stated job — *admin registers products and chooses which ones
are published* — has no implementation at all. A print shop cannot add a product without a
developer editing a seed file and running a migration command.

This change builds that half: the admin writes products, and the public catalog reflects it.

It also has to build the auth guard, because it cannot be deferred. The `workspace-toolchain`
spec already requires that *no route SHALL exist under `/api/admin` until the auth guard that
protects that prefix is in place* — a rule `health.spec.ts` asserts today. Mounting
`/api/admin/products` without a guard would leave create, update and delete open to any caller who
can reach the API. So the guard ships here, and the interactive auth feature (sign-out, session
expiry, password change) stays deferred as agreed.

## What Changes

**The admin boundary stops being theoretical.** Until now `/api/admin/*` answered `404` because
nothing was mounted there — not because a guard rejected anything. This change mounts routes under
that prefix and makes the guard real:

| Endpoint | Surface | Guard |
|---|---|---|
| `POST /api/admin/auth/login` | admin | **exempt** — it is how a session is obtained |
| `GET /api/admin/auth/me` | admin | guarded |
| `GET /api/admin/products` | admin | guarded |
| `POST /api/admin/products` | admin | guarded |
| `GET /api/admin/products/:id` | admin | guarded |
| `PATCH /api/admin/products/:id` | admin | guarded |
| `DELETE /api/admin/products/:id` | admin | guarded |

No endpoint under `/api/public` changes. The catalog keeps its existing contract, its existing
whitelist, and its existing tests.

- **Session cookie.** `POST /api/admin/auth/login` verifies the password with **argon2** and sets
  `token=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/api/admin`. Logout is deferred with the rest
  of the interactive auth feature; the endpoint to obtain a session is not.
- **The guard is applied at the route-prefix level.** One global guard covering `/api/admin/*`,
  so a route added later cannot forget it. Exactly one route is exempt, and a test pins the exempt
  set to that one route.
- **A `User` model** with a `passwordHash` and a `tokenVersion`. The guard compares the token's
  version against the stored one, so a password change invalidates every issued token. The
  password-change endpoint that bumps it is deferred; the column and the check ship now.
- **Login is rate-limited** through `@nestjs/throttler`.
- **Admin product writes.** Create, read (any publication state), update — including the publish
  toggle, a state transition that belongs in the service — and delete.
- **A second response shape.** The admin surface returns an `AdminProduct`: the public seven fields
  plus `published`, `createdAt` and `updatedAt`, because the admin has to see and set publication
  state. It is a separate type from the public `Product` and gets its own explicit whitelist
  mapper, so the two cannot be confused.
- **An admin console** at `/admin`: a sign-in page, a product list, and create/edit forms. Server
  components for the shell, client components for the interactive leaves, TanStack Query for server
  state, and the `QueryClientProvider` mounted in `app/admin/layout.tsx` — never the root layout.

## Capabilities

### New Capabilities

- `admin-auth`: the authenticated admin surface — the route-prefix guard, the session cookie and
  its attributes, the login route and its rate limit, and the `tokenVersion` check that makes a
  password change invalidate existing tokens.
- `product-management`: the admin product contract — creating, reading, updating, publishing and
  deleting a product, the `AdminProduct` response shape, and the validation every write is held to.
- `admin-console`: the admin web surface — the `/admin` route group, the sign-in form, the product
  list and the product form, and the rule that no public route imports from any of it.

### Modified Capabilities

- `workspace-toolchain`: *The unauthenticated surface is explicit* changes. Its current text
  forbids any route under `/api/admin` until a guard exists, and its scenario asserts that every
  such path answers `404`. Routes now exist and the guard is in place, so the requirement is
  restated as: the public surface stays read-only and exactly as named, and every route under
  `/api/admin` requires a valid session. The `health.spec.ts` assertions that pin `404` for
  `/api/admin/*` are rewritten to pin `401` without a session.

`product-catalog` and `catalog-pages` are **not** modified. Nothing about what a visitor sees
changes.

## Impact

**New files.** `apps/api/src/modules/auth/**` (controller, service, guard, DTOs),
`apps/api/src/modules/products/dto/create-product.dto.ts` and `update-product.dto.ts`,
admin methods on the existing products controller / service / repository, `toAdminProduct` in
`product.mapper.ts`, a `User` model and migration, and `apps/web/app/admin/**`,
`apps/web/lib/api.ts` and `apps/web/lib/queries/**` on the web side.

**Modified.** `schema.prisma` (the `User` model), `app.module.ts` (the auth module and the global
guard), `health.spec.ts` (the admin-path assertions), `.env.example` (`JWT_SECRET` and the seeded
admin credentials), `prisma/seed.mjs` (the admin user), `CLAUDE.md`'s approved-dependency table
where a package moves from *allowed* to *installed*, and `packages/shared/src/index.ts` (the
`AdminProduct` type).

**Dependencies.** Four packages install, and **none is new to the approved table** — all four are
already listed in `CLAUDE.md` and none needs a justification it does not already have: `argon2`,
`@nestjs/jwt` and `@nestjs/throttler` for `apps/api`, and `@tanstack/react-query` for `apps/web`.

Vendoring the shadcn/ui components the console needs installs the Radix primitives those
components are built on — `@radix-ui/react-alert-dialog`, `@radix-ui/react-label` and
`@radix-ui/react-slot`. The table allows exactly this ("plus the Radix primitive a given shadcn/ui
component needs"), and each one is named in `tasks.md` 4.1 rather than arriving as a side effect of
a CLI run. They are not optional: `CLAUDE.md` forbids hand-rolling a dialog, and the delete
confirmation is a dialog.

No package outside the table is added, and in particular `@nestjs/mapped-types` is **not** added —
the update DTO is written out explicitly rather than derived with `PartialType`, which is what that
package would have been for. The shadcn/ui components themselves are vendored as files in this
repo, not consumed as a library.

**No new product field is stored.** The `AdminProduct` shape adds `published`, `createdAt` and
`updatedAt` to what the *admin* receives. All three are already columns on the model and all three
remain absent from the public surface, whose whitelist this change does not touch. They are not
public-safe and are not treated as such.

**Breaking behavioural change within the repo.** Unauthenticated requests to any `/api/admin/*`
path change from `404` to `401`. Nothing consumes that behaviour except the integration suite,
which is updated in the same change.

**Production.** Unaffected in scope: no deploy configuration is added. The guard reads
`JWT_SECRET` through `ConfigService`, so the deployed service needs that variable set before this
ships, which is noted as a risk in `design.md`.

## Non-goals

- **No logout, session expiry handling, password change, or "remember me."** The guard, the cookie
  and the login route ship; the interactive auth feature stays deferred.
- **No password-change endpoint**, and therefore nothing that bumps `tokenVersion` in this change.
- **No second user, no roles, no permissions.** One admin user, as `CLAUDE.md` specifies.
- **No image upload.** `photoUrl` is a URL the admin types; there is no storage bucket, no upload
  endpoint and no new dependency for either.
- **No soft delete, and no undo.** Delete removes the row.
- **No bulk operations, no CSV import, no duplicate, no drag-to-reorder.**
- **No category management.** `category` stays free text on the product, and `/categoria/:slug`
  stays unbuilt — it is not part of registering a product.
- **No public-surface change** of any kind, and no pricing, stock movement, orders or invoicing.
- **No global client store.** The filter state goes in the URL and form state stays local, per the
  reasoning in `docs/standards/data-fetching.md`.
