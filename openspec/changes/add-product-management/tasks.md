# Tasks

## 1. Dependencies, schema and configuration

- [x] 1.1 Add `argon2`, `@nestjs/jwt` and `@nestjs/throttler` to `apps/api` — all three are already
      in the approved table in `CLAUDE.md`. Verify `npm install` succeeds and that each appears as a
      direct dependency of `apps/api/package.json`, with `pg` still absent from every manifest.
- [x] 1.2 Add the `User` model to `apps/api/prisma/schema.prisma` — `id`, `username` (unique),
      `passwordHash`, `tokenVersion` (default 0), `createdAt`, `updatedAt`. Verify
      `npm exec -w apps/api -- prisma migrate dev` applies cleanly and `prisma migrate status`
      reports no drift.
- [x] 1.3 Read `JWT_SECRET` and the session lifetime through `ConfigService`, and fail at boot with a
      named error when `JWT_SECRET` is absent rather than signing with `undefined`. Add
      `JWT_SECRET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD` and the lifetime to `.env.example`, and note
      in `CLAUDE.md` under *Local development* that the API will not start without them. Verify:
      with `JWT_SECRET` unset the API exits at boot naming the missing variable; with it set,
      `npm run dev -w apps/api` starts and `GET /api/public/health` answers `200`.
- [x] 1.4 Supply a test `JWT_SECRET` from `apps/api/test/integration/vitest.integration.config.mts`
      through `env:`, the way `DATABASE_URL` is already supplied, so the integration suite does not
      read the developer's `.env`. Verify `npm run test:integration` runs with `JWT_SECRET` absent
      from the shell environment.
- [x] 1.5 Extend `apps/api/prisma/seed.mjs` to upsert one user from `ADMIN_USERNAME` and
      `ADMIN_PASSWORD`, hashing with argon2 and leaving the `update` half **empty**, with a comment
      recording why (a seed that rewrote the hash would silently reset the password). Verify by
      running the seed twice: `passwordHash` and `tokenVersion` are byte-identical across both runs,
      and the stored hash verifies against `ADMIN_PASSWORD` with argon2.

## 2. The session and the guard

- [x] 2.1 Create `apps/api/src/modules/auth/` with `auth.module.ts` and `users.repository.ts`
      (lookup by username, lookup by id), so that every Prisma query over `User` lives in the
      repository. Verify `npm run build -w apps/api` passes and `auth/` contains no direct
      `PrismaService` use outside the repository.
- [x] 2.2 Write the pure cookie reader the guard needs, so no `cookie-parser` dependency is added
      (see design D3). Unit tests cover: a present cookie, an absent one, several cookies in one
      header, surrounding whitespace, a value containing `=`, and an empty or malformed header.
      Verify `npm run test -w apps/api` passes and the reader has no import of Express.
- [x] 2.3 Add `auth.service.ts`: verify a supplied password against the stored hash with argon2, and
      issue and verify a session token carrying the account id and its `tokenVersion`. Unit tests
      with a fake repository cover the correct password, a wrong password, an unknown username, and
      that the last two produce the same outcome — no branch that distinguishes them.
- [x] 2.4 Add `auth.guard.ts` and the exported `UNAUTHENTICATED_ADMIN_ROUTES` constant. Unit tests
      cover: the constant holds **exactly one** entry; a non-admin path passes with no cookie; an
      admin path with no cookie is refused; an admin path whose token version differs from the
      stored one is refused; and the exempt route passes with no cookie. Verify
      `npm run test -w apps/api` passes.
- [x] 2.5 Add `auth.controller.ts` — `POST /api/admin/auth/login` setting the cookie exactly as
      `admin-auth` specifies (`HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/api/admin`, no token in
      the body) and `GET /api/admin/auth/me`. Register `AuthModule` in `AppModule` with the guard as
      an `APP_GUARD` provider. Add `admin-fallback.controller.ts` for the `admin-auth` scenario that
      refuses an admin path matching no route — a guard only runs on a matched route, so the prefix
      needs a handler to run on (design D2, amended during implementation). Verify against a locally
      running API: login answers `200` and its `Set-Cookie` carries all four attributes; its body
      contains no token; `me` answers `200` with the cookie and `401` without it; `/api/admin`,
      `/api/admin/` and `/api/admin/nothing-here` each answer `401` with no cookie and `404` with
      one; and the public routes are unchanged.
- [x] 2.6 Apply `ThrottlerGuard` and `@Throttle` to the login handler **only** — not globally, so
      the public catalogue is not throttled. Verify: sign-in beyond the configured limit answers
      `429`, and the same number of requests to `GET /api/public/products` all answer `200`.
- [x] 2.7 Rewrite `apps/api/test/integration/health.spec.ts` so its `ADMIN_PATHS` assertions expect
      `401` rather than `404`, and add the `admin-auth` integration tests: an admin path with no
      cookie is `401`; a forged cookie is `401`; a refused `POST` leaves the product list unchanged;
      a path under `/api/admin` matching no route is `401`, and `404` once a session is held; login
      sets the documented cookie and returns no token; a wrong password and an unknown username
      answer with the same status and body; incrementing the stored `tokenVersion` invalidates a
      session that worked a moment earlier. Verify `npm run test:integration` passes.

## 3. The admin product API

- [x] 3.1 Add `AdminProduct` to `packages/shared` and `toAdminProduct(row)` to
      `product.mapper.ts`, written as an explicit whitelist. Unit tests assert the returned key set
      is exactly `id`, `name`, `description`, `price`, `photoUrl`, `quantity`, `category`,
      `published`, `createdAt`, `updatedAt`; that `price` is `toFixed(2)`; and that the public
      mapper's key set is still exactly the seven `product-catalog` names. Verify
      `npm run test -w apps/api` passes. **The `packages/shared` half of the original verification
      is not achievable and is dropped:** that package has no `test` script and its approved
      dependency list is "none", so it cannot run Vitest without a dependency this change is not
      allowed to add. `AdminProduct` is a type-only addition with no runtime code, and the key-set
      assertions live beside the mapper that produces the object, in
      `apps/api/src/modules/products/product.mapper.spec.ts`. **Corrected while writing 4.3:** the
      type was declared `interface AdminProduct extends Product` while its own doc comment argued
      against exactly that. It is now written out in full, because `extends` runs the coupling the
      wrong way — a field added to the *public* `Product` would become part of the admin contract
      and the admin mapper would fail to compile until it returned a field the admin surface was
      never meant to expose. No runtime behaviour changes: the mapper already returned all ten
      fields, and its key-set test is untouched.
- [x] 3.2 Add `CreateProductDto` and `UpdateProductDto`, written out rather than derived from
      `PartialType` (design D8). The price is a string matching the named pattern in design D9;
      quantity is an integer of at least zero. Unit tests cover the pattern's boundaries — accepted:
      `"0"`, `"12"`, `"12.5"`, `"12.50"`, `"12345678.99"`; rejected: `"12.555"`, `"12,50"`,
      `"123456789"`, `""`, `"abc"`, `12.5` as a JSON number — and quantity accepting `0` while
      rejecting `-1` and `2.5`. Verify `npm run test -w apps/api` passes. **Amended during
      implementation (design D8):** the five fields a row cannot hold as nothing use
      `@ValidateIf(isAbsent)` rather than `@IsOptional()`, so `{"name": null}` is a `400` rather
      than a `500` out of Prisma; the two nullable columns keep `@IsOptional()`, where `null` is a
      legitimate "clear this". Tests assert both halves of that distinction.
- [x] 3.3 Add `findAll`, `findById`, `create`, `update` and `remove` to `products.repository.ts` —
      queries only, no rules — with `remove` returning the deleted row or `null` so the service can
      answer `404`. Verify `npm run build -w apps/api` passes and no service or controller imports
      `PrismaService`. Prisma's `P2025` is caught here and turned into `null`, so no layer above
      learns an ORM error code.
- [x] 3.4 Add `listAll`, `findById`, `create`, `update` and `remove` to `products.service.ts`,
      mapping through `toAdminProduct`, defaulting `published` to `false` on create, owning the
      publish/unpublish transition, and throwing `NotFoundException` for an unknown id. Unit tests
      with a fake repository cover: create defaults to unpublished; update applies only the fields
      present and leaves the rest alone; setting the publication state is applied through the
      service; and update and remove on an unknown id throw `NotFoundException`. Verify
      `npm run build -w apps/api` and `npm run test -w apps/api` pass.
- [x] 3.5 Add the admin routes to `products.controller.ts` under `@Controller('admin/products')` —
      list, retrieve by id, create answering `201`, patch, delete — each taking a validated DTO and
      a `ParseUUIDPipe` on the id. Integration tests cover: the list includes unpublished products
      ordered by name; an empty catalogue is `200` with `[]`; a created product is `201`, carries
      exactly the ten admin fields, defaults to unpublished, and is absent from the public
      catalogue; a patch applies present fields only and `404`s on an unknown id; a delete removes
      the product and `404`s on an unknown id; every rejection the `product-management` spec names
      answers `400` and leaves the list unchanged; a malformed id on patch answers `400` without a
      lookup. Verify `npm run test:integration` passes. `AdminProductsController` is a second class
      in the same file, with no `@UseGuards`: the guard is registered globally, so the admin routes
      are covered without this file depending on the auth module at all.

## 4. The admin console

- [x] 4.1 Vendor the shadcn/ui components the console needs — `button`, `input`, `label`, `table`,
      `badge`, `alert-dialog` — with `npx shadcn@latest add` from `apps/web`. This is where the
      Radix primitives those components need (`@radix-ui/react-alert-dialog`,
      `@radix-ui/react-label`, `@radix-ui/react-slot`) enter the tree, which the approved table
      allows for exactly this. Verify every file lands flat at `components/ui/*.tsx` and
      `npm run build -w apps/web` passes. **Two corrections were needed to what the CLI wrote:**
      it installed the umbrella `radix-ui` package (everything Radix publishes) and an unrelated
      npm package called `cn`, neither of which is in the approved table. Both were removed and
      replaced with `@radix-ui/react-{alert-dialog,label,slot}` and
      `class-variance-authority` — the latter is imported by `button` and `badge` and was
      previously only present as a transitive dependency. The vendored files' six `cn` imports
      were repointed at this repo's `@/lib/utils`, which is the alias `components.json` declares,
      and `<Slot.Root>` became `<Slot>`, which is how the standalone primitive exports it.
- [x] 4.2 Add `lib/api.ts`: one request helper that sets `credentials: 'include'` and throws an
      `ApiError` carrying the HTTP status, so a `401` can be told apart from a failure (design D12).
      Unit tests stub `fetch` at the boundary and cover a success, an error body that is not JSON,
      and a refused request. `npm run test -w apps/web` passes (79 tests). The helper answers with
      an `unknown` body rather than a type parameter, because a generic return would be a claim it
      cannot check; the console's shapes are parsed at the boundary in `lib/`, as the catalog's are.
- [x] 4.3 Add the query key factory at `lib/queries/product-keys.ts` — no string literals in
      components — plus the hooks over it (`useProducts`, `useCreateProduct`, `useUpdateProduct`,
      `useDeleteProduct`, `useSession`). Verify `grep -rn "queryKey" apps/web/app apps/web/components`
      finds no string literal key, and that every mutation invalidates `productKeys.all`. Two hooks
      were added beyond the named list because the routes they call exist and the screens in 4.5
      and 4.7 need them: **`useProduct`** (the edit form needs one product, and the task list's
      detail query key had no reader without it) and **`useSignIn`** (4.5's form). Both follow the
      same rules. Boundary parsers for the admin payloads were added in `lib/admin-products.ts` and
      `lib/admin-session.ts` with their own specs — a response body is a boundary, exactly as
      `catalog.ts` treats it. `useSignIn` invalidates the session key rather than writing the
      response into the cache, because "the cookie was set" and "this app knows who is signed in"
      are two different claims and only the server can settle the second. 111 web tests pass.
- [x] 4.4 Add `app/admin/layout.tsx` as a server component rendering a `'use client'`
      `AdminProviders` that holds the `QueryClientProvider` with a lazy initialiser. Verify
      `grep -rn "QueryClientProvider" apps/web/app` matches only the admin tree, and that the public
      pages' build output does not carry it (design D12, `CLAUDE.md`'s rule that it never mounts in
      the root layout). Verified against the build rather than by reading: each route's
      client-reference manifest lists its chunks, and only `/admin/page`'s list contains a chunk
      that mentions TanStack Query — `/page` and `/produtos/[id]/page` name chunks with none. The
      `grep` matches `app/admin/providers.tsx` and one comment in the root layout that explains why
      the provider is not there.
- [x] 4.5 Add `/admin/login`: a plain form posting to the sign-in route, showing the product list on
      success, an error and no session on failure, and requiring no session to be shown. **Done
      after 4.6, not before it:** this task's observable behaviour is "shows the product list on
      success", which needs a list to reach, so the route it sends a signed-in person to had to
      exist first. The order is the only thing that changed. The form keeps the credentials in local
      `useState` and nothing else — there is no session state to set, because the session is the
      `HttpOnly` cookie the browser attaches by itself, and on success the component only navigates.
      It is a `<form>` with two controlled inputs, so the browser's own `required` is the only
      pre-flight validation; no validation library is approved for this screen. The refusal sentence
      comes from `lib/failure-messages.ts` (shared with 4.7's forms) and is derived from the
      *status*, which is what keeps an unknown username indistinguishable from a wrong password. The
      page itself makes no request, so it needs nothing to arrange "requires no session". The
      in-browser walkthrough belongs to 5.3; here, `npm run test -w apps/web` (133 tests) and
      `npm run build -w apps/web` both pass, with `/admin/login` in the route list.
- [x] 4.6 Add the `/admin` product list: every product with its publication state visible, and an
      explicit empty-catalogue message rather than a blank table. Put the presentation decisions
      into a pure function under `apps/web/lib/` with unit tests — the `CLAUDE.md` rule that logic a
      component needs lives in `lib/` and reaches the component as a prop. The decisions extracted
      are `publicationLabel` (pt-BR "Publicado"/"Rascunho"), `catalogueSummary` (the pluralisation
      boundary, tested at 0/1/2/11) and `EMPTY_CATALOGUE_MESSAGE`; the price and stock helpers
      already in `lib/` are reused rather than restated. `components/AdminProductList/` holds the
      list, its row and the badge, with the row showing the stored quantity rather than the
      visitor-facing stock level — in the console the number is the fact being managed.
- [x] 4.7 Add the create and edit forms, submitting to the admin routes and reporting a rejected
      write to the person who made it. Extract the form-to-payload step into a pure function under
      `apps/web/lib/` with unit tests covering an untouched publication state and a price kept as
      typed. `lib/product-form.ts` holds the values, `toCreatePayload`, `toUpdatePayload` and the
      field bounds; `components/ProductForm/` holds the shared form (`index.tsx`), its field list
      (`ProductFields.tsx`) and one labelled input (`TextField.tsx`), and `CreateProductForm` /
      `EditProductForm` are the two screens that differ only in what a submit becomes. The edit
      payload is a **difference** against what was loaded, which is what makes "an untouched
      publication state" observable: the `published` key is absent, so the route leaves the field
      alone and a person editing a price on a published product cannot unpublish it by accident.
      The price crosses as the characters that were typed — never through `Number` — which is
      design D9 applied on the client. Two additions beyond the task's text, both because the
      screens need them: `lib/admin-routes.ts` (the console's page addresses, needed by the links
      the forms would otherwise be unreachable without) and the four field-length bounds, mirrored
      from the DTOs with the API's `400` still named as the authority. The routes are
      `/admin/produtos/novo` and `/admin/produtos/[id]`, pt-BR like the public tree; the list links
      to both. The browser walkthrough of this task's behaviour is 5.3, since this repo writes no
      browser tests. 182 web tests pass and `npm run build -w apps/web` lists both routes.
- [x] 4.8 Add the publication toggle to the list, going through the update route and invalidating
      the list. `components/AdminProductList/PublicationToggle.tsx` owns the `useUpdateProduct`
      mutation, so each row's pending and failed states belong to that row rather than to the list;
      it sends `{ published: !published }` and nothing else, which is the smallest body that can
      change the state and one that cannot alter a price. The refresh is not arranged here:
      `lib/queries/products.ts` invalidates the product keys in the mutation's `onSuccess`, which is
      the single place these writes do that. The visible word is the action, from
      `publicationActionLabel` in `lib/`, tested to differ from the badge's `publicationLabel`, and
      the product's name is added to the accessible name because a column of identical buttons tells
      a screen reader nothing. Verified against the running API with the exact body the toggle
      builds: a created draft is absent from `GET /api/public/products`,
      `PATCH {"published":true}` makes it appear, `PATCH {}` answers `200` and changes nothing, and
      the smoke product was removed afterwards. 185 web tests pass; the build and `npm run lint`
      pass.
- [x] 4.9 Add delete to the list behind the shadcn `alert-dialog` — never a hand-rolled dialog — and
      make any console page whose requests are refused for want of a session show the sign-in page
      rather than an error or an empty screen. `components/AdminProductList/DeleteProductButton.tsx`
      is the vendored `alert-dialog` (Radix underneath: focus trapped, Escape and cancel both close
      without deleting, announced as an alert dialog), with the confirmation sentence from
      `deleteConfirmation` in `lib/`, which names the product and says the deletion cannot be undone
      — design D11's hard delete is why that sentence is not optional. `AdminProviders` now installs
      a `QueryCache` whose `onError` sends the console to `/admin/login` when `isRefusedSession`
      says the refusal was about the session, which puts that decision at the cache rather than on
      each screen — the same reasoning as the API's prefix-level guard, so a page added later cannot
      forget it. It is deliberately on the **query** cache only: a refused *write* is answered where
      the person is, by `writeFailureMessage`, because navigating somebody away from a form they
      were filling in is worse than a sentence. `isRefusedSession` is unit-tested for the four cases
      that matter, including that a fault or an unreachable API is not an expired session — treating
      one as the other is a redirect loop nobody can leave. **The browser half of this task's
      verification — clearing the cookie, reloading the list, seeing sign-in — is the console
      walkthrough in 5.3**, which is this repo's only browser coverage by design, and the delete
      request was verified against the running API (the smoke product was created, published,
      patched with an empty body and removed; every answer `200`). 192 web tests pass, and the
      build and `npm run lint` pass.

## 5. Integration verification

- [x] 5.1 Confirm the public surface is untouched: `GET /api/public/health` and both catalog routes
      answer as before with no cookie and no authorization header, set no cookie, and
      `POST /api/public/products` is still `404` — the `workspace-toolchain` scenarios, unchanged
      except for the admin prefix. Verify `npm run test:integration` covers all four. All four were
      already covered and no test had to be added: `health.spec.ts` asserts health's `200` with no
      credential and an unchanged body, that the catalog route sets no cookie, and that a `POST` to
      it is `404` and leaves the catalog byte-identical; `products.spec.ts` asserts "requires no
      credentials and sets no cookie" once on the list and once on a single product, the latter
      fetched by an identifier it inserted itself. `npm run test:integration` passes: 6 files, 124
      tests.
- [x] 5.2 Walk a product across both surfaces: create it unpublished and confirm it is absent from
      `GET /api/public/products`; publish it and confirm it appears; unpublish it and confirm it is
      absent and answers `404` by its own identifier; remove it and confirm the same. Verify these
      as integration tests, since they are the only place the admin and public surfaces are observed
      together. Added as a closing `describe` in `admin-products.spec.ts` — the file that already
      owns the cross-surface assertions, because its header says why only this tier can make them.
      The walk creates the product through the admin route rather than inserting it, so it starts
      where a real one does, and it asserts both surfaces after each of the four steps; the second
      test compares a draft's answer with a never-existing identifier's answer directly rather than
      against literals, since the requirement is that the two are *the same*. The steps themselves
      were already covered one by one; what was missing was the sequence, which is what catches a
      transition that is right on the surface that was written and wrong on the one nobody
      re-checked. 126 integration tests pass.
- [ ] 5.3 Walk the console by hand and record what was observed — the repo writes no e2e tests
      deliberately, so this is the console's only coverage. Sign in; see the list with an unpublished
      product marked; create a product; edit it; toggle publication and confirm the change on the
      public site; delete it through the confirmation dialog; and confirm no session token is
      readable from `localStorage` or `sessionStorage` at any point.
- [x] 5.4 Run `npm run lint`, `npm run build`, `npm run test` and `npm run test:integration` from the
      repo root, and confirm all four pass. All four pass: `lint` clean; `build` builds
      `packages/shared`, then `apps/api` (with its `prisma generate` step) and `apps/web` (seven
      routes: `/`, `/produtos/[id]`, `/admin`, `/admin/login`, `/admin/produtos/novo`,
      `/admin/produtos/[id]`, `/_not-found`); `test` runs 353 unit tests (161 API, 192 web);
      `test:integration` runs 126 across 6 files.
