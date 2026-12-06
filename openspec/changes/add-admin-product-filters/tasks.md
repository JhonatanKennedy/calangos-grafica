# Tasks

## 1. Filter Rules

- [x] 1.1 Add `apps/web/lib/admin-product-filters.ts` with the filter types, defaults, and pure
      parsing/serialising helpers: `parseProductFilters` (trimmed name, unknown values fall back
      to all), `filtersQueryString` (defaults omitted, values URL-encoded), `hasActiveFilters`,
      `filteredSummary`, and `NO_MATCHES_MESSAGE`. Add
      `apps/web/lib/admin-product-filters.spec.ts` covering defaults, valid and malformed
      parameters, whitespace-only names, omission of defaults, encoding of spaces, `0 de N` and
      singular totals. Verify `npm run test -w apps/web` passes.
- [x] 1.2 Add `normalizeName` and `filterProducts` to the same module. `normalizeName` folds
      case, diacritics and surrounding whitespace; `filterProducts` combines name, publication,
      and stock with AND, treats `quantity > 0` as in stock and `0` as out of stock, and does not
      mutate its input. Extend the unit test with accented names, partial matches, each filter
      value, an AND combination, and a check that the original array is unchanged. Verify
      `npm run test -w apps/web` passes.

## 2. Filter Bar

- [x] 2.1 Create `apps/web/components/AdminProductFilters/index.tsx` as a client, presentational
      leaf: a labelled search `Input`, two `<fieldset>`/`<legend>` button groups (publication:
      Todos / Publicados / Rascunhos; stock: Todos / Em estoque / Esgotados) using `Button` with
      `aria-pressed` and the default/outline variants, and a "Limpar filtros" button rendered
      only when a filter is active. It receives the effective filters and change callbacks as
      props and holds no data. Verify `npm run lint` passes and the component imports only
      vendored `ui/` primitives and shared `lib/` helpers.

## 3. List Integration

- [x] 3.1 Wire `AdminProductList` to the URL: parse filters from `useSearchParams`, filter
      `useProducts()` data during render, push discrete filter changes and a debounced name
      change with `router.push(..., { scroll: false })`, adopt the name on `popstate`, and render
      the filter bar above the summary/table. Show `filteredSummary` when filters are active, the
      no-match message when the visible list is empty, and keep the existing empty-catalogue
      screen untouched when the catalogue itself is empty. Verify in the running app: every
      filter narrows the rows, a combined filter intersects them, clearing restores all rows, and
      no extra `GET /api/admin/products` request is logged when a filter changes.
- [x] 3.2 Wrap `<AdminProductList />` in a `Suspense` boundary in `apps/web/app/admin/page.tsx`
      with the loading sentence as fallback. Verify `npm run build -w apps/web` passes after the
      dev server is stopped (a build running beside `next dev` breaks the API watcher).

## 4. Integration Checks

- [x] 4.1 Run `npm run lint` and `npm run test` from the repo root and confirm both pass,
      including the untouched API workspace.
- [x] 4.2 Walk the console with the dev server: type an accented name and confirm the list
      updates immediately; reload and confirm the URL restores every filter; use back/forward and
      confirm the controls and list follow; produce a zero-result filter and confirm
      "0 de N produtos", the no-match sentence, and the still-available controls; confirm the
      public catalog shows no filter UI.
- [x] 4.3 Confirm the change stayed in the web app: `git diff --stat` has no edits under
      `apps/api/`, both `contracts.ts` files are unchanged, and no `package.json` gained a
      dependency.
