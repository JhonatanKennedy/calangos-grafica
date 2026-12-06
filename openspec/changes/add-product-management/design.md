# Design

## Context

See `proposal.md` — Why. What shapes the approach here:

- `apps/api` has strict layering, and `products/` already has a controller, service and repository
  serving the *public* surface. The admin surface is a second set of routes over the same domain,
  not a second domain.
- `/api/admin/*` is currently unmapped, so every path under it answers `404`. `health.spec.ts`
  pins that.
- No guard, no session, no user model, and none of `argon2`, `@nestjs/jwt` or `@nestjs/throttler`
  is installed — though all three are already in `CLAUDE.md`'s approved table.
- `docs/standards/data-fetching.md` already specifies where the admin provider goes, how query
  keys are built, and that `GET /api/admin/auth/me` is how the console learns whether a session
  exists. This design follows it rather than inventing a parallel structure.
- `apps/web` has no `/admin` route group and no `@tanstack/react-query`.

## Goals / Non-Goals

**Goals:**

- Make `/api/admin/*` genuinely protected, by a mechanism that a future route cannot forget.
- Give the admin a working write path over products, and a console that uses it, without
  disturbing the public catalog's contract or its tests.

**Non-Goals:**

- The interactive auth feature (sign-out, session-expiry UX, password change, remember-me).
- Any second account, role or permission.
- Any change to `/api/public/*`. If a task here appears to need one, the design is wrong.

## Decisions

### D1 — The guard is global and prefix-scoped; the exemption is data

The guard is registered with `APP_GUARD` from the auth module — not with `@UseGuards` on each
controller, and not from `main.ts`. `@UseGuards` is rejected because `CLAUDE.md` requires the
protection to be a property of the prefix: a controller added next year must be protected without
its author doing anything, and a decorator is exactly the thing that gets omitted.

A global guard runs for *every* request, so it returns `true` immediately when the request path is
not under `/api/admin`. That keeps the public surface's behaviour identical, and the existing
public tests are what prove it — a global guard that broke the catalog would fail them.

The exemption is a constant, not a decorator:

```ts
export const UNAUTHENTICATED_ADMIN_ROUTES = [
  { method: 'POST', path: '/api/admin/auth/login' },
] as const;
```

A `@Public()` decorator is the Nest idiom and was rejected: an opt-out decorator scattered across
controllers makes "what is exempt?" a search, and each new use is a silent widening. The constant
is one list, it is read by the guard, and a unit test asserts its length is exactly one. That is
what makes the `admin-auth` requirement *"establishing a session is the only exemption"* testable
rather than aspirational.

### D2 — The guard rejects before the handler runs, and 401 replaces 404

`canActivate` throws `UnauthorizedException`. Nest evaluates guards before the route handler, so a
rejected `POST` never reaches the service — the `admin-auth` scenario *"a refused request changes
nothing"* is a property of where the check sits, not of the handler being careful.

This turns every `/api/admin/*` path from `404` to `401`. That is deliberate: it does not tell an
unauthenticated caller which admin routes exist. The `workspace-toolchain` delta records the
change, and `health.spec.ts` is rewritten in the same task.

**Amended during implementation.** A guard is attached to a *route*, so it runs only after a
request has matched a handler — and a path under `/api/admin` that matches no route never enters
a guard chain, leaving Express to answer `404`. Verified against a running server: with only the
guard registered, `GET /api/admin/nothing-here` was `404`. So the requirement *"an admin path
matching no route is still refused"* needs a route to run on, and
`admin-fallback.controller.ts` supplies one: a `@Controller('admin')` whose handlers match the
prefix and everything below it and throw `NotFoundException`. The guard runs first, so an
unauthenticated caller gets `401` and an authenticated one gets the `404` they have a right to.
It is registered after `AuthController` and in the last-imported module, because Express matches
in registration order and a wildcard declared before a real route would shadow it.

### D3 — The session is a JWT in a cookie, read without `cookie-parser`

The token carries the account id and its `tokenVersion`, is signed with `JWT_SECRET` read through
`ConfigService`, and expires.

Express's `res.cookie()` needs no middleware, but reading `req.cookies` does, and `cookie-parser`
is not in the approved dependency table. So the guard reads `req.headers.cookie` through a small
pure function in the API — split on `;`, find the name, decode — with its own unit tests. That is
less machinery than a dependency and it is testable without a request object, which a middleware
would not have been.

Attributes are exactly what `CLAUDE.md` specifies: `HttpOnly`, `Secure`, `SameSite=Lax`,
`Path=/api/admin`. `Path` is doing real work — it keeps the session cookie off `/api/public`
entirely, which is the boundary the repo cares most about. `Secure` is safe on `http://localhost`
because browsers treat localhost as a trustworthy origin.

### D4 — A `User` row with a `tokenVersion`, checked but never bumped yet

One row: `id`, `username` (unique), `passwordHash`, `tokenVersion`, timestamps. The guard compares
the token's version with the stored one and rejects a mismatch, which is what makes a password
change end existing sessions.

The endpoint that *changes* a password is deferred, so nothing increments `tokenVersion` in normal
operation yet. The column and the check ship now anyway, because the alternative is a guard whose
contract changes when auth lands — and the invalidation is testable today by incrementing the
stored value directly, which is what the `admin-auth` scenario does.

### D5 — The admin user is seeded, and re-seeding never overwrites it

`prisma/seed.mjs` upserts one user from `ADMIN_USERNAME` and `ADMIN_PASSWORD`, hashing with argon2.
The `update` half of the upsert is **empty**.

This matters: a seed that rewrote the hash on every run would silently reset the password to
whatever `.env` says, and — once the password-change endpoint exists — would also invalidate a
chosen password. An idempotent seed that does not own the credential after the first run is the
correct trade. The cost is that changing `ADMIN_PASSWORD` after the first seed has no effect;
recovering means deleting the row, which is honest about what happened.

### D6 — A second response shape, and a second whitelist

The admin needs `published`, `createdAt` and `updatedAt`; the public surface must never have them.
So an `AdminProduct` type goes in `@calangos/shared` beside `Product`, and `product.mapper.ts`
gains `toAdminProduct(row)` — written as an explicit whitelist for the same reason
`toPublicProduct` is, and with its own key-set assertion.

Returning the Prisma row directly is rejected for the reason `CLAUDE.md` gives: a projection fails
open, so the next column added to the model appears on the admin surface by default. `AdminProduct`
is mapped in the **service**, beside the public mapping, so the repository stays a query layer and
the controller stays HTTP-shaped.

### D7 — New backend code, placed by layer

| Code | Layer | Why there |
|---|---|---|
| admin routes on `products.controller.ts` | controller | HTTP shape only; `@Controller('admin/products')` |
| `auth.controller.ts` | controller | the login route and `me`; sets the cookie |
| `admin-fallback.controller.ts` | controller | the unmatched-path handlers the guard needs a route for (D2, amended) |
| `products.service.ts` — `listAll`, `create`, `update`, `remove` | service | the publish transition and the 404 decisions live here |
| `auth.service.ts` | service | password verification and token issuance |
| `auth.guard.ts` | (guard, module-level) | a guard is not a service; it depends on the token service and the repository |
| `users.repository.ts` | repository | every Prisma query over `User` |
| `products.repository.ts` — `findAll`, `findById`, `create`, `update`, `remove` | repository | queries only; `remove` returns the deleted row or `null`, so the service can answer 404 |

`products.module.ts` gains nothing structural — the repository is already exported. `auth.module.ts`
is new and registers the `APP_GUARD`.

### D8 — The update DTO is written out, not derived

`@nestjs/mapped-types` provides `PartialType`, which is the obvious way to build
`UpdateProductDto` from `CreateProductDto`. It is **not** in the approved table, so the update DTO
is written out with every field allowed to be missing.

The cost is that adding a field means editing two DTOs. That cost is accepted rather than paid for
with a dependency, and it is the kind of duplication `CLAUDE.md`'s dependency rule is asking for.

**Amended during implementation: "may be missing" is not the same validator for every field.**
Writing the DTO with `@IsOptional()` everywhere made `{"name": null}` a *valid* body, which reached
Prisma as `name: null` and answered `500` from a constraint violation — a bad input reported as a
server fault. The two cases are genuinely different:

- The fields a row cannot hold as nothing — `name`, `price`, `quantity`, `category`, `published` —
  use `@ValidateIf(isAbsent)`, which skips validation only on `undefined`. Sending `null` is then
  refused as a `400`, which is what it is.
- The nullable columns — `description`, `photoUrl` — keep `@IsOptional()`, because `null` is a value
  a caller may legitimately send and it means "clear this". Omitting them still means "leave it".

The distinction is the whole shape of the route: `null` clears, absent leaves alone, and a caller
who sends `null` for a field that has no empty state hears about it rather than breaking the write.

### D9 — Price crosses as a decimal string in both directions

The DTO takes `price` as a string matching `^\d{1,8}(\.\d{1,2})?$` — eight integer digits and two
decimals, which is exactly what `Decimal(10, 2)` holds. A JSON number is rejected as a type error.

Accepting a number and converting would reintroduce the rounding the public mapper exists to avoid:
`12.1` is not representable as a binary float, and a price that changes on the way to the database
is worse than a validation message. The mapper's `.toFixed(2)` on the way out stays.

### D10 — Rate limiting is scoped to the login route

`ThrottlerModule` is registered, and `ThrottlerGuard` is applied to the login handler only, via
`@UseGuards(ThrottlerGuard)` plus `@Throttle`.

Applying it globally would put a rate limit on the public catalog — a behaviour change to the
unauthenticated surface that this change has no business making, and one that `workspace-toolchain`
does not sanction.

### D11 — Delete is a hard delete

No soft-delete column, no `deletedAt`. Nothing references a product, there is no audit requirement,
and `CLAUDE.md` explicitly rules out inventory movement — so a tombstone would be state with no
reader. The console asks for confirmation before deleting, which is a UI concern, not a data one.

### D12 — The console follows `data-fetching.md` literally

- `app/admin/layout.tsx` stays a server component and renders `AdminProviders`; `AdminProviders`
  is a client component holding the `QueryClientProvider` with a lazy initialiser.
- Query keys come from `lib/queries/product-keys.ts`, and every mutation invalidates
  `productKeys.all` so a list and any open detail view both refresh.
- All requests go through `lib/api.ts`, which sets `credentials: 'include'` — the cookie is
  `HttpOnly`, so nothing else can attach it.
- No global store. The product list's filters go in the URL; form state is local `useState`.

`lib/api.ts` throws an `ApiError` carrying the HTTP status, which is what lets the session hook
treat `401` as *signed out* rather than as a failure — the `admin-console` requirement that a
console page with no session returns to sign-in depends on that distinction existing somewhere.

### D13 — The public/admin boundary

- **No public route changes.** `/api/public/products` and `/api/public/products/:id` keep their
  contract, their whitelist and their tests.
- The only externally visible change is `/api/admin/*` answering `401` instead of `404` when
  unauthenticated.
- The session cookie is `Path=/api/admin`, so it is never sent to a public route — the boundary is
  enforced by the browser as well as by the guard.
- No public route imports `lib/api.ts`, `lib/queries/`, or anything under `app/admin/`. The
  catalog is server-rendered and keeps fetching on the server.

### D14 — Configuration

`JWT_SECRET` is required and read through `ConfigService`; the auth module fails at boot with a
named error when it is absent, rather than signing with `undefined`. `.env.example` gains
`JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` and the session lifetime.

The integration config supplies a `JWT_SECRET` of its own through `env:`, the way it already
supplies `DATABASE_URL`. Integration tests therefore do not depend on a developer's `.env`, which
is the same reason the existing redirect exists.

## Risks / Trade-offs

- **The guard's prefix test depends on the path Express sees.** If the global `api` prefix were not
  applied before the guard, or the path were reported without it, the guard would either miss admin
  requests or reject public ones. → The integration suite asserts both directions: every admin path
  `401` without a session, and the catalog `200` without one. Getting it wrong fails the suite in
  one direction or the other.
- **The exemption is the one hole in a prefix-wide guard.** → It is a single constant, unit-tested
  for length, and the spec names it as the only one.
- **`tokenVersion` is inert until the auth feature lands.** → Recorded above and in the proposal;
  the guard's check is tested by incrementing the stored value.
- **No sign-out.** A session cannot be ended from the UI until the auth feature lands; clearing the
  cookie is the only way. → Accepted with the deferral, and listed in the proposal's non-goals.
- **A re-seed will not update a changed `ADMIN_PASSWORD`.** → Deliberate (D5). The seed is
  idempotent rather than authoritative, and this is recorded where the seed is written.
- **`Secure` on a non-localhost HTTP origin would drop the cookie.** → Only affects a non-TLS
  deployment, which the deploy constraints already rule out; noted in case anyone runs the API on a
  LAN address.
- **The console is not covered by automated tests.** The repo writes no e2e tests, deliberately. →
  Its scenarios are validated by hand, and the logic worth testing is extracted into
  `apps/web/lib/` as pure functions with unit tests — the same split the catalog used.

## Migration Plan

1. The Prisma migration adds the `User` table. It is additive; nothing existing is rewritten.
2. `JWT_SECRET`, `ADMIN_USERNAME` and `ADMIN_PASSWORD` must be present before the new API starts.
   A deployment that ships the code without them fails at boot rather than serving an unsigned
   session — loud, and early.
3. Unauthenticated requests to `/api/admin/*` change from `404` to `401`. Nothing in this repo
   consumes that except the integration suite, updated in the same change.
4. Rollback is a redeploy of the previous revision; the `User` table is unreferenced by it and can
   be dropped by a later migration if the direction is abandoned.
