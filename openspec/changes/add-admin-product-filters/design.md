# Design

See `proposal.md` for motivation and `specs/admin-product-filters/spec.md` for the behavior
contract.

## Context

- `AdminProductList` is a client component that calls `useProducts()` once and renders every row
  from that one result. `GET /api/admin/products` already returns `published` and `quantity`.
- `docs/standards/data-fetching.md` requires admin list search and filters to live in the URL via
  `useSearchParams`, and forbids copying server data into component state.
- `/admin` is statically prerendered by Next. A client component that calls `useSearchParams`
  must sit under a `Suspense` boundary or the build fails.
- The console already has vendored `Input`, `Label`, and `Button` components and no Select
  component; adding Radix Select would add a dependency for three options per filter.

## Goals / Non-Goals

**Goals:**

- Filtering that is instant, shareable through the URL, and survives reload and back/forward.
- One source of truth for the product data: the existing Query cache.
- Pure filter/parse/serialise logic in `lib/` with unit tests, and a presentational filter bar.

**Non-Goals:**

- No API query parameters, server filtering, pagination, sorting, or saved preferences.
- No debounced refetching and no new request when a filter changes.
- No change to the public catalog or to the admin auth boundary.

## Decisions

### D1. Filter in the browser over the already-loaded list

The list is already fetched in one request and is small. Filtering the array during render
keeps the network out of the interaction, satisfies the spec's "no additional request"
requirement, and avoids adding query parameters to an API whose public/admin contract is stable.

Alternative rejected: filtered API endpoints. It would move three simple predicates into the
backend, add refetching per keystroke, and expand the admin API contract for no gain at this
catalogue size.

### D2. URL shape and fallback

| Query parameter | Values | Omitted when |
|---|---|---|
| `q` | trimmed name text | empty |
| `publication` | `published`, `draft` | all |
| `stock` | `in`, `out` | all |

Defaults are omitted, so an unfiltered list has a clean `/admin` URL. Parsing treats unknown or
malformed values as the default rather than throwing: the URL is user-editable and a bad value
must not break the console. Query strings are built with `URLSearchParams`, so a name containing
spaces or `&` is encoded correctly.

### D3. Pure logic in `apps/web/lib/admin-product-filters.ts`

The module owns:

- `ProductFilters` and the two filter-value unions;
- `parseProductFilters`, accepting any object with `get(name): string | null` so both
  `URLSearchParams` and Next's `ReadonlyURLSearchParams` fit;
- `filtersQueryString`, `hasActiveFilters`, `filterProducts`, `normalizeName`;
- `filteredSummary` (e.g. `0 de 12 produtos`) and `NO_MATCHES_MESSAGE`.

`filterProducts` is a pure `filter` over the array and never mutates its input. Name matching
uses `normalize('NFD')`, strips combining marks, lowercases, and trims, which makes the pt-BR
accented catalogue searchable from an unaccented keyboard. Publication and stock are simple
predicates; stock uses the stored number (`> 0` vs `=== 0`) and never interprets it as a package
size. Counts reuse `catalogueSummary` from `lib/admin-product-list.ts`.

### D4. UI: one filter bar of vendored primitives

`components/AdminProductFilters/index.tsx` is a client, presentational leaf:

- a labelled `Input` (`type="search"`) for the name;
- two button groups built as `<fieldset>`/`<legend>` with `aria-pressed` on each `Button`, styled
  with `variant="default"` for the active option and `variant="outline"` otherwise;
- a `Button variant="ghost"` labelled "Limpar filtros" shown only when a filter is active.

A button group makes the current state visible at a glance and costs no dependency. Selects
would hide two of three states behind a popover and require a new Radix package.

`AdminProductList` decides what to render. When the catalogue is empty, it keeps showing the
existing empty-catalogue message and no filter bar. When products exist, it shows the bar and
either the filtered table, or the count plus `NO_MATCHES_MESSAGE` when the visible array is
empty. The summary is `catalogueSummary` when no filter is active and `filteredSummary` otherwise.

### D5. URL state flow

- Publication and stock are read from `useSearchParams`; changing either calls `router.push` with
  the next full filter set and `{ scroll: false }`.
- The name input keeps a local `useState` value so typing is synchronous, while the local value
  is also what the list filters on. After a short debounce, the name is written to the URL with
  `router.push`. Discrete filters push immediately, including the current local name.
- A `popstate` listener adopts the name from `window.location.search`, which covers back and
  forward navigation; publication and stock update through `useSearchParams` on the same
  navigation.

This is a deliberate, narrow exception to "derive everything from `useSearchParams`": a fully
controlled input whose value round-trips through an async router navigation can drop keystrokes.
The URL remains the durable record — reload, share, back and forward all restore it — while the
input's own state exists only to make typing immediate. No server data is copied into state.

### D6. `Suspense` at the page boundary

`app/admin/page.tsx` wraps `<AdminProductList />` in a `Suspense` with the existing loading
sentence as fallback. The boundary sits in the server page because that is where Next requires
it for a statically prerendered route; it does not move the `QueryClientProvider` or any admin
code into a public route.

## Backend placement

None. This change adds no controller, service, repository, DTO, Prisma query, or endpoint code.
If server-side filtering is ever justified, the query parameter would be a DTO on the existing
admin controller and the predicate a repository concern — explicitly out of scope here.

## Public / admin boundary and auth cookie

No boundary change: the only new code runs under `/admin`, reads the existing admin-only
`published` field, and returns no product field to a public surface. No product field is added.
The auth cookie is untouched: filter changes call `router.push` within the page and issue no API
request, so nothing is sent to or from `/api/admin`; the existing list request still goes through
`lib/api.ts` with `credentials: 'include'` and is still protected by the route-prefix guard.

## Risks / Trade-offs

- **History noise from name typing** → debounced `router.push`, so at most one entry per pause
  rather than one per keystroke; discrete filters push once.
- **A stale debounce firing after a back navigation** → the effect's cleanup clears the timer
  whenever the name or URL parameters change, and the `popstate` listener updates the name state.
- **Duplicated filtering rules if the API later filters too** → the rules live in one pure
  module; a future server filter would call that module's predicates or move them deliberately,
  not reimplement them in a component.
- **Client-side filtering does not scale to a very large catalogue** → pagination is a separate
  change with its own API contract; the current scope is the shop's catalogue size.

## Migration Plan

No data or API migration. Deploying the web app is sufficient; no environment variable is added.
Rollback is the previous web build, which ignores the query parameters and shows the full list.
