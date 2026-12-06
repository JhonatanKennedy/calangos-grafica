# Proposal

## Why

The console lists every product in one flat table. That is enough while the catalogue is small,
but the shop owner already needs to answer "which products are still drafts?" and "what is out of
stock?" by reading the whole list, and finding one product by name means scrolling. A filter bar
turns those three recurring questions into one click each without changing what the console stores
or what the public catalog exposes.

## What Changes

- Add a filter bar above the console's product table with three independent filters:
  - **name** — a case- and accent-insensitive substring match on `name`;
  - **publication** — all / published / draft;
  - **stock** — all / in stock / out of stock (`quantity > 0` vs `quantity === 0`).
- The three filters combine with AND: a product appears only when it matches every active filter.
- Filter state lives in the URL's query string (`q`, `published`, `stock`), so the filtered view is
  shareable, survives a reload, and the browser's back button restores it. Defaults are omitted
  from the URL.
- Filtering happens in the browser over the single `useProducts()` result. No request is refetched
  when a filter changes, and the filters do not become server data.
- Add a "Limpar filtros" action when at least one filter is active.
- Show "0 de N produtos" and a specific empty result message when filters exclude every product,
  distinct from the existing empty-catalogue message.
- No changes to the API, the wire contracts, the database, authentication, or the public catalog.

## Capabilities

### New Capabilities

- `admin-product-filters`: the console's product list can be narrowed by name, publication state,
  and stock state, with the filter state held in the URL and no effect outside `/admin`.

### Modified Capabilities

None. The behavior is additive to the console; the existing `admin-console` capability in the
pending `add-product-management` change is not modified, so this change stays independently
archiveable.

## Non-goals

- No server-side filtering, pagination, sorting, or a new query parameter on
  `GET /api/admin/products`.
- No changes to the public catalog, its queries, or any public route.
- No persisted filter preferences, saved views, or filtering by category or price.
- No new dependency: the controls use the vendored `Input`, `Label`, and `Button` components.
- No change to the admin session, auth cookie, or guard.

## Endpoints Touched

None. The change reads the same `GET /api/admin/products` response that the console already
fetches. No route under `/api/public` or `/api/admin` is added, removed, or changed.

## Public / Admin Boundary

The filter bar lives on `/admin` only. It consumes data that the admin query layer already
receives, so no field becomes public and no public route imports admin code. The existing `AdminProduct`
shape (including `published`) stays admin-only.

## Dependencies

None added or removed. The bar is composed from `Input`, `Label`, and `Button` in
`components/ui/`, which are already vendored.

## Product Fields

No product field is added, removed, or exposed. Filtering uses the existing admin-only
`published` field and the already-public `name` and `quantity`; none of them gains a public
surface because of this change.

## Impact

- `apps/web/app/admin/page.tsx` — wrap the list in a `Suspense` boundary (required by
  `useSearchParams` on the statically prerendered `/admin` route).
- `apps/web/components/AdminProductList/` — read filters from the URL, filter during render, and
  render the filter bar and filtered states.
- New `apps/web/components/AdminProductFilters/` — the filter bar.
- New `apps/web/lib/admin-product-filters.ts` plus its unit test — URL parsing/serialisation and
  pure filtering.
- `apps/web/lib/admin-product-list.ts` — possibly a filtered-summary helper.
- No API workspace, contract, or dependency changes.
