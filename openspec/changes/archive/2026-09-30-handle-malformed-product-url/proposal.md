# Proposal

## Why

A visitor who opens a product URL whose identifier is not a well-formed identifier gets a **500**.
That covers `/produtos/nao-e-um-identificador`, and also a stale or truncated link that lost a
character somewhere on the way.

The API is behaving correctly and should keep behaving correctly: `GET /api/public/products/:id`
rejects a malformed identifier with `400` before any lookup runs, which is what `product-catalog`
requires. The fault is in the web app. `fetchProduct` resolves to `null` only on `404` and throws
on everything else, so a `400` from the API becomes an unhandled exception and Next serves an
error page.

Design D9 of `add-product-catalog` chose that deliberately — but for a different event, an API
that is *unreachable*. The two have been conflated. A rejection the API produced on purpose is an
answer about the address, not a fault: from a visitor's point of view "this address cannot name a
product" and "no product has this address" are the same fact, and both should be a not-found
page. Today one of them is a server error, which is wrong for the visitor and wrong for a
crawler.

## What Changes

- The product page's fetch distinguishes the API's two *"there is no product at this address"*
  answers — `400` for an identifier that cannot be a valid identifier, `404` for one that names
  nothing — from its genuine failures, and resolves to `null` for both.
- `notFound()` therefore runs for both, and a malformed product URL renders the catalog's
  not-found response instead of an error.
- Every other status keeps throwing: a `5xx`, an unreachable API or a body that does not parse
  remains an exception. A catalog that renders a quiet not-found page while the API is down is
  harder to notice than one that fails, which is the property D9 was protecting.

The API does not change. `GET /api/public/products/:id` keeps answering `400` for a malformed
identifier: that is a distinct, actionable condition for an API consumer, and `product-catalog`
requires it. The translation belongs on the page, because only the page knows that a visitor sees
no difference between the two answers.

**Endpoints touched: none.** This change adds, removes and modifies no route. It changes how the
web app consumes one existing endpoint, `GET /api/public/products/:id`, which lives under
**`/api/public`** and stays unauthenticated. No cookie is sent or read on this path and
`/api/admin` is not involved anywhere in this change.

## Capabilities

### New Capabilities

- `catalog-pages`: what the public catalog's HTML routes do — how a product URL that names no
  product is answered by the page, as distinct from how the API answers a request for one. This
  is a new capability because `product-catalog` specifies the API contract and nothing else: its
  every requirement is written against `/api/public/products`, and none of them describe a page.
  Page behaviour has to live somewhere, and putting it here keeps the API contract from acquiring
  requirements about HTML that no API consumer can observe.

### Modified Capabilities

None. `product-catalog`'s requirements are unchanged, including the one that makes this change
necessary: a malformed identifier is still rejected as a bad request, before any lookup runs.

## Non-goals

- **Changing the API's `400` to a `404`.** It would delete a real distinction to fix a display
  problem, and it would contradict a requirement this change leaves alone.
- **A pt-BR `not-found.tsx`.** The pages will keep using Next's built-in not-found page, whose
  copy is not pt-BR. That is a gap, and it is about page chrome rather than about which status a
  URL gets; bundling it here would mix the two.
- **An `error.tsx`, or any catch-all that swallows failures.** Deliberate: D9's property is that
  a real fault surfaces. Only the two rejection statuses are translated.
- **Caching or ISR on the catalog pages.** The pages are server-rendered on demand and the build
  reaches no API, which task 11.1 of `add-product-catalog` verified from the route table. Nothing
  here disturbs it.
- **The category routes** `/categoria/:slug` that `CLAUDE.md` names but nothing has built yet.
- **No dependency is added.** This is a change to one function and its tests.

## Impact

- `apps/web/lib/catalog.ts` — `fetchProduct` gains the second accepted status; the two status
  codes become named constants beside the existing `NOT_FOUND`.
- `apps/web/lib/catalog.spec.ts` — unit tests for both accepted statuses and for the statuses
  that must still throw.
- `apps/web/app/produtos/[id]/page.tsx` — unchanged. It already calls `notFound()` whenever
  `fetchProduct` resolves to `null`; it simply starts receiving `null` in one more case. That is
  the point of having put the decision in the fetcher rather than in the page.
- No API file, no migration, no `packages/shared` type, no configuration.
- Sequencing: `catalog-pages` is a new capability, so archive this change only after it is
  implemented; the main spec is created by the sync. Both this change and `add-product-catalog`
  are unarchived, and `add-product-catalog` should be archived first because it is already
  complete — otherwise its deltas are still outstanding when this one's main spec is created.
