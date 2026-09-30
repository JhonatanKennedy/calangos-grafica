# Tasks

## 1. The shared contract

- [x] 1.1 Add `Product` to `packages/shared` with exactly the seven public fields — `id`, `name`,
      `description` (`string | null`), `price` (`string`), `photoUrl` (`string | null`),
      `quantity` (`number`), `category` (`string`) — and export it from `src/index.ts`. Verify
      `npm run build -w packages/shared` succeeds and `cd apps/api && npx tsc --noEmit` resolves
      the import.

## 2. Driver adapter and the data model

- [x] 2.1 Add `@prisma/adapter-pg@7.10.0` to `apps/api`'s dependencies — `pg` is not declared,
      because the adapter carries it as its own direct dependency — add the adapter to
      `CLAUDE.md`'s approved-dependency table, and replace the Prisma 7 paragraph that says
      nothing builds a `PrismaClient` yet. Verify `npm install` succeeds and
      `npm ls @prisma/adapter-pg pg 2>&1` shows `pg` only beneath `@prisma/adapter-pg`.
- [x] 2.2 Add the `Product` model to `apps/api/prisma/schema.prisma` — `id` a UUID, `price`
      `Decimal @db.Decimal(10, 2)`, `published` a boolean, `category` required,
      `description`/`photoUrl` optional, timestamps, and `@@index([published, category, name])`
      — and create the migration with `npm exec -w apps/api -- prisma migrate dev --name add_product`.
      Verify `npm exec -w apps/api -- prisma migrate status` reports no pending migration and
      `docker compose exec postgres psql -U calangos -d calangos -c '\d "Product"'` lists every
      column and the index.
- [x] 2.3 Make the generated client non-optional, since this change is what makes the API import
      `@prisma/client`: run `prisma generate` at the head of the API's `build`, `dev` and
      `test:integration` scripts, and stop `prisma.config.ts` failing when `DATABASE_URL` is
      unset (generation opens no connection, but loading the config resolves the URL eagerly).
      Also correct `CLAUDE.md`'s Prisma commands, which use `npx prisma … -w apps/api` — `npx`
      forwards `-w` to Prisma, which rejects it. Verify a build from a checkout with no `.env`
      and no `node_modules/.prisma`: `mv .env /tmp/env.bak && rm -rf apps/api/dist
      packages/shared/dist node_modules/.prisma && npm run build` succeeds, then restore `.env`.

## 3. The connection and the integration tier

- [x] 3.1 Add `apps/api/src/prisma/prisma.service.ts` (extends `PrismaClient`, reads
      `DATABASE_URL` through `ConfigService`, builds `new PrismaPg(...)`, connects on
      `onModuleInit`, disconnects on `onModuleDestroy`) and a `@Global()` `prisma.module.ts`, and
      register `PrismaModule` in `AppModule`. Verify `npm run lint` and `cd apps/api && npx tsc
      --noEmit` pass.
- [x] 3.2 Add a `globalSetup` to `apps/api/vitest.integration.config.mts` that refuses a
      `TEST_DATABASE_URL` whose database name does not end in `_test`, creates the database
      through a `PrismaPg`-backed `PrismaClient` pointed at the maintenance `postgres` database
      when it is absent, and runs `prisma migrate deploy` against it. Replace the `.env.example`
      comment that defers the database's creation. Verify `npm run test:integration` applies the
      migration to `calangos_test` and the existing health suite still passes. Done as
      `test/integration/global-setup.mts` — `.mts`, not `.ts`, because `import.meta.url` is
      rejected in a file that `module: nodenext` builds as CommonJS, and the file is ESM; that
      also adds `test/**/*.mts` to `tsconfig.json`'s `include` so it is still type-checked.
      Verified against the running Compose instance: the first run created `calangos_test`,
      applied `20260930150502_add_product` to it, and passed the 7 health tests; a second run
      reported no pending migrations and passed again; a `TEST_DATABASE_URL` naming `calangos`
      exited 1 with the refusal message; and one naming a nonexistent `calangos_probe` also
      exited 1 without creating it, which is what shows the suffix check runs before anything is
      created or migrated.
- [x] 3.3 Settle whether the test transform emits decorator metadata, which Nest needs to
      resolve `PrismaService`'s constructor injection. It already does — Vite auto-discovers the
      workspace `tsconfig.json`, whose `experimentalDecorators` and `emitDecoratorMetadata` oxc
      honours — so no vitest config key is added. Record the dependence in
      `vitest.integration.config.mts`, since removing either tsconfig setting fails a boot rather
      than a type-check. Verified by running the suite: 7 tests pass with the injecting provider
      wired, so `AppModule` booted. Design D10 carries the repair if a future Vitest stops
      auto-discovering the file.

## 4. The repository

- [x] 4.1 Add `apps/api/src/modules/products/products.repository.ts` with `findPublished()`
      (published, ordered by `name`), `findPublishedByCategory(category)` and
      `findPublishedById(id)` (both filters included in the query), plus `products.module.ts`
      wired into `AppModule`. Add `apps/api/test/integration/products.repository.spec.ts` and
      verify it passes: it inserts rows directly against the real database and covers ordering,
      the published filter, the category filter, `findPublishedById` returning `null` for an
      unpublished row, and both list queries returning an empty array on an empty table. Also
      sets `env: { DATABASE_URL: TEST_DATABASE_URL }` in `vitest.integration.config.mts`, which
      the task did not name and the tier cannot work without — the app reads `DATABASE_URL`
      through `ConfigService`, so without it these suites query the development database. See
      design D8's closing paragraph. Verified: 19 tests pass across both suites, and the
      development database still has zero `Product` rows afterwards.

## 5. The public field whitelist

- [x] 5.1 Add `apps/api/src/modules/products/product.mapper.ts` exporting
      `toPublicProduct(row: ProductRow): Product`, naming all seven fields explicitly, and
      `product.mapper.spec.ts`. Verify the unit tests pass and that they assert the returned key
      set is exactly those seven, that `price` is `"12.50"` for a stored `12.50`, that null
      `description` and `photoUrl` stay present as nulls, and that no `published`, `createdAt` or
      `updatedAt` key appears. Verified: 8 assertions pass, including the whole-price case
      `12` → `"12.00"`.

## 6. The service

- [x] 6.1 Add `apps/api/src/modules/products/products.service.ts` with `listPublic(category?)`
      and `findPublicById(id)`, the latter throwing `NotFoundException` when the repository
      returns `null`. Add `products.service.spec.ts` with a hand-written fake repository and
      verify it passes: it covers both list variants delegating to the right query, results
      mapped through `toPublicProduct`, and the not-found throw. Verified: 11 assertions pass.
      The fake is cast, because `ProductsRepository`'s private `prisma` field makes its type
      nominal — the reason is written down in the suite rather than left as an unexplained
      `as unknown as`.

## 7. The HTTP surface

- [x] 7.1 Add `dto/list-products-query.dto.ts`, `products.controller.ts` (`@Controller('public/
      products')`, `@Get()`, `@Get(':id')` with `ParseUUIDPipe`), and the global
      `ValidationPipe` in `configureApp`. Add `apps/api/test/integration/products.spec.ts` and
      verify `npm run test:integration` passes it: it covers every scenario in
      `specs/product-catalog/spec.md` — the list, the published filter, the category filter, the
      empty results, the exact key set over the wire, the `"12.50"` price, the `400`, and the
      `404` for both an unknown and an unpublished identifier. Verified: 24 scenarios pass.
      Writing the "same status and the same body" scenario exposed a defect in 6.1 — the service
      echoed the identifier in its `NotFoundException` message, so the two bodies could never be
      identical. The message is now a constant, and a unit test pins that it does not contain the
      identifier.
- [x] 7.2 Extend the integration suite with the scenarios this change adds to
      `workspace-toolchain` — `POST /api/public/products` answers `404` and leaves the catalogue
      unchanged, and a catalogue request sets no cookie — and verify
      `npm run test:integration` passes them alongside the existing admin-prefix checks. Both
      are in `health.spec.ts`, which is the suite that owns the unauthenticated-surface
      requirement; the per-route "no credentials" checks stay in `products.spec.ts`. Verified:
      45 tests pass across the three suites.

## 8. The seed

- [x] 8.1 Add `apps/api/prisma/seed.mjs` (loads the root `.env` with `process.loadEnvFile`,
      constructs a `PrismaClient` with the `pg` adapter, upserts a handful of products by fixed
      UUID) and wire it through `migrations.seed` in `apps/api/prisma.config.ts`. Verify
      `npm exec -w apps/api -- prisma db seed` succeeds when run twice in a row without duplicating rows,
      and that `GET /api/public/products` returns the seeded products. Verified: seven rows
      after the first run and seven after the second; the list returns the six published ones
      with `"12.50"` and exactly the seven keys. Seven seeded, one unpublished, so the filter and
      the stock badge are both visible in development. Checking the by-identifier route as well
      caught a defect the list route hides: four of the fixed ids lacked the RFC 4122 variant
      marker, which the `uuid` column accepts and `ParseUUIDPipe` does not, so those products
      answered `400`. Corrected, and the constraint is recorded in the seed and in design D11.

## 9. The web app's pure logic

- [x] 9.1 Add `apps/web/lib/catalog.ts` — the two `CATALOG_PATH` values, `parseProduct` /
      `parseProductList` narrowing `unknown` to `Product`, and the two server-side fetchers — and
      verify `catalog.spec.ts` passes, including the cases where a malformed payload, a
      non-object, and a wrong-typed field each throw. Also adds `lib/request-origin.ts`, which
      this task did not name: taking the origin as an argument is what keeps `catalog.ts` free of
      `next/headers`, so its fetchers stay callable from a unit test with `fetch` stubbed. See
      design D9. Verified: 31 assertions pass.
- [x] 9.2 Add `apps/web/lib/product-status.ts` and `apps/web/lib/format-price.ts` with their
      specs, and verify the unit tests pass: `stockLevel` at `0`, at the threshold, one above it
      and at a negative, and `formatPrice("12.50")` producing the pt-BR currency string while
      `formatPrice("12.5")` produces the same one. Verified: 12 assertions pass. `formatPrice` is
      asserted on the currency marker and the digits rather than on the whole literal, so the
      non-breaking space `Intl` puts after `R$` does not make an unrelated ICU update look like a
      bug here.

## 10. The catalog UI

- [x] 10.1 Add `components/ProductCard/` with `index.tsx`, `ProductImage.tsx`, `PriceTag.tsx`
      and `StockBadge.tsx`, each taking the formatted price and the stock level as props rather
      than computing them. Verify `npm run lint` and `cd apps/web && npx tsc --noEmit` pass, and
      that the card renders correctly in both light and dark mode.

      Done: lint and `tsc --noEmit` clean. The light/dark check was made by inspection, not
      visually: every token the card and both pages use (`background`, `foreground`, `card`,
      `border`, `muted`, `muted-foreground`, `primary`, `destructive`, `ring`) is redefined in
      the `.dark` block of `app/globals.css`, and neither `components/` nor `app/` contains a
      raw palette class (`bg-gray-100`) or a colour literal (`#rrggbb`, `rgb()`) anywhere. A
      colour that bypassed the token layer is the only way this card could break in one theme
      and not the other, and there is none. Confirming the rendering itself still needs eyes on
      a browser.
- [x] 10.2 Replace `apps/web/app/page.tsx` with the catalog list, fetching through the app's own
      origin as the health page did. Verify with `npm run dev` that the seeded product names
      appear in the server-rendered HTML (`curl -s localhost:3001` contains them) and that the
      page contains no `'use client'`.

      Done: `curl -s localhost:3001` contains all six published names, the three badge labels
      and the prices as `R$ 7,50` / `R$ 129,00` / …, and `/produtos/<id>` links for each. The
      count of `use client` in the response is `0`. (Each name appears twice: once in the HTML
      and once in the RSC payload.) The unpublished seed product appears in neither.
- [x] 10.3 Add `apps/web/app/produtos/[id]/page.tsx`, calling Next's `notFound()` when the API
      answers `404`. Verify a seeded identifier renders the product and an unknown identifier
      answers `404`.

      Done: `/produtos/0f2b1c7a-6d3e-4a51-9b8c-1e2f3a4b5c60` answers `200` with the name, the
      description and `R$ 12,50`; an identifier belonging to no product answers `404`, and so
      does the unpublished product's — which is the point of the API answering those two cases
      identically.

      Not covered by this task, and left as it stands: a *malformed* identifier
      (`/produtos/nao-e-um-identificador`) answers `500`. The API rejects it with `400` before
      any lookup, by spec, and `fetchProduct` treats everything that is not a `404` as a
      failure, which is what design D9 chose for a catalog whose API is unreachable. Raised
      with the user rather than changed here, since making it a `404` is behaviour this task
      does not specify.

## 11. Integration checks

- [x] 11.1 Verify the build needs no infrastructure: stop the API and Postgres, remove
      `packages/shared/dist`, `apps/api/dist` and `apps/web/.next`, then run `npm run build` from
      the repository root and confirm it succeeds — the property design D9 chose, and the one a
      later change switching to ISR would silently lose.

      Done: with nothing listening on `:3000`, `:3001` or `:5432` and all three output
      directories removed, `npm run build` succeeds end to end. `next build` reports `/` and
      `/produtos/[id]` as `ƒ` (server-rendered on demand) and only `/_not-found` as static, so
      the build neither prerendered a catalog route nor reached for an API — which is the
      property itself, visible in the route table rather than merely inferred from a zero exit
      status. A change that made these pages static would flip both to `○` and this check would
      catch it.
- [x] 11.2 Verify the whole surface from a clean start: `docker compose down -v`, `docker compose
      up -d`, `npm exec -w apps/api -- prisma migrate dev`, `npm exec -w apps/api -- prisma db seed`, then
      `npm run lint`, `npm test`, `npm run test:integration`, `npm run format:check` and
      `npm run dev`, browsing the catalogue in a browser.

      Done: the volume was wiped; `migrate dev` applied `20260930150502_add_product` to an empty
      database; `db seed` wrote 7 rows, 6 published, `Cartaz A1` deliberately not. `npm run lint`
      clean, `npm test` 23 + 52, `npm run format:check` clean, `npm run test:integration` 45 —
      that last one creating and migrating `calangos_test` from nothing rather than reusing it.
      The development database still held its 7 rows afterwards, which is the `env: {
      DATABASE_URL }` redirection proving its worth: without it this run would have truncated the
      seeded data.

      `npm run dev` serves the catalogue at `localhost:3001` with all six published names, 6
      distinct `/produtos/<id>` links and `Cartaz A1` absent. Caveat: "browsing in a browser"
      stands as an HTTP check against the browser-facing origin, not a person looking at a
      rendered page — say so rather than claim the visual pass.
- [x] 11.3 Verify the boundary by hand against the running development server: `GET
      /api/public/products` answers without credentials and sets no cookie, `POST
      /api/public/products` answers `404`, and every path under `/api/admin` still answers `404`.

      Done: `GET /api/public/products` is `200` with no `Set-Cookie` and exactly the 7 expected
      fields (`category, description, id, name, photoUrl, price, quantity`) — the whitelist point
      from the proposal, still trivially true because every field is public-safe. `POST` to the
      same path is `404`, so the route exists only for `GET`. `/api/admin`, `/api/admin/products`,
      `/api/admin/products/:id`, `/api/admin/auth/login`, `/api/admin/users` and
      `/api/admin/session` all answer `404`, and the one that was probed for a cookie sets none.
      Nothing under `/api/admin` is mounted yet; the prefix is simply unmapped, which is the
      intended 404 rather than a guard. Worth re-running this task unchanged once the admin
      module lands.
