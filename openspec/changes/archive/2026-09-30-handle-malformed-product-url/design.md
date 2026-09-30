# Design

## Context

See `proposal.md` — Why, and `specs/catalog-pages/spec.md` for the behaviour this must produce.

The relevant current state is four lines of `apps/web/lib/catalog.ts`:

```ts
export async function fetchProduct(origin: string, id: string): Promise<Product | null> {
  const response = await fetch(`${origin}${productPath(id)}`, { cache: 'no-store' });
  if (response.status === NOT_FOUND) return null;
  if (!response.ok) throw new Error(`The product route answered ${response.status}.`);
  return parseProduct(await response.json());
}
```

`app/produtos/[id]/page.tsx` calls it and runs `notFound()` when it resolves to `null`. The page
has no other branch, and that is deliberate.

On the API side, `ProductsController` validates the route parameter with `ParseUUIDPipe`, so an
identifier that is not a UUID is rejected by Nest with `400` before `ProductsService` runs at all.
`ParseUUIDPipe` is stricter than the `uuid` column: it requires the RFC 4122 variant marker, which
is the trap `add-product-catalog` recorded as its D11.

Design D9 of `add-product-catalog` is the decision this change amends, and it is worth quoting its
reasoning exactly: *"Anything that is not a `404` stays an exception: a catalog that renders an
empty page while the API is down is harder to notice than one that fails."* That reasoning is
sound and this change keeps it. What it got wrong is the premise that every non-`404` is the same
kind of event. A `400` from `ParseUUIDPipe` is not a fault: the API worked perfectly and answered
the question. Treating a deliberate answer as an outage is what produces a `500` for a URL that
merely names nothing.

## Goals / Non-Goals

**Goals:**

- One place decides which API answers mean "there is no product here", and it is the fetcher that
  already owns that question — not the route file, and not the API.
- The page keeps its single branch. It should not learn to read HTTP status codes to gain this
  behaviour.
- D9's property survives intact and is pinned by a test: a genuine fault still throws, and still
  cannot be mistaken for an empty catalog.

**Non-Goals:**

- No change to the API's statuses, to `ParseUUIDPipe`, or to any backend layer.
- No `error.tsx`, no `not-found.tsx`, no catch-all.
- No change to how the pages are rendered or cached; `headers()` keeps them out of prerendering,
  so `npm run build` still reaches no API.

## Decisions

### D1. The translation belongs in `fetchProduct`

Three places could hold the rule, and the third is the only one that holds up.

*Rejected — the API answers `404` for a malformed identifier.* It reads tidily, and it is the
wrong layer twice over. `product-catalog` requires the `400`, and the requirement is not
arbitrary: a malformed identifier and an absent one are genuinely different facts about a
*request*, and an API consumer that sends a buggy identifier wants to be told so rather than
getting a `404` that suggests its identifier was well-formed and merely unused. More
fundamentally, the API has no way to know its caller is a page: it would be flattening a real
distinction to spare one client from a translation job, and every other client would lose the
signal.

*Rejected — the page inspects the status.* The page's whole job today is "if `fetchProduct` says
there is no product, call `notFound()`". Teaching it to interpret status codes gives it a second
job, moves HTTP detail into a route file where the code standards put presentational wiring, and
obliges every future caller of the fetcher to repeat the same interpretation or get it wrong.

*Chosen — `fetchProduct` resolves to `null` for both statuses.* The function's doc comment already
declares what it means: it resolves to `null` when the API says there is no product, and throws
otherwise. This change does not alter that contract, it corrects one entry in the set of statuses
that satisfy it. The page is untouched.

### D2. Exactly `400` and `404` mean "no product" — nothing else joins them

For this route the identifier in the path is the only input, so the only way to earn a `400` is
`ParseUUIDPipe` rejecting that identifier. There is no query parameter, no body, and no header the
handler reads. So on this route a `400` can be read as "this address cannot name a product", which
is exactly what the spec wants a visitor to be told.

Everything else keeps throwing: `5xx`, a network failure, and a `200` whose body fails
`parseProduct` — that last one included, because a body this app cannot parse is a contract break
and not an empty catalog.

Both statuses become named constants beside the existing `NOT_FOUND`, so the rule is one readable
list rather than two magic numbers.

*Alternative rejected — accept any non-`5xx`.* It would be shorter and it would quietly absorb the
next surprise status the API invents. Naming the two makes the set a decision someone has to
change on purpose.

*Alternative rejected — return a discriminated result (`'found' | 'absent' | 'rejected'`).* More
precise, and useless here: the page does exactly the same thing with `absent` and `rejected`, and
a type whose two variants are never treated differently invites a future reader to look for a
difference that is not there. If a later page does need to tell them apart — a search page saying
"that is not a valid code" rather than "no such product" — widening one function is cheap, and
that change will have a reason the current one does not.

### D3. The not-found answer is Next's, produced in the web app

The page calls `notFound()`, so the `404` comes from the Next server, not from the API. Worth
saying plainly because the two are now indistinguishable by construction: the page answers `404`
for an identifier the API called malformed just as it does for one the API called absent, which is
what `specs/catalog-pages/spec.md` requires. The API's `400` never reaches the browser as a `400`
on this route — a page's status describes the page, and there is no page.

Next's built-in not-found page is used as-is; its copy is not pt-BR, which the proposal lists as a
non-goal rather than a thing to fix here.

*Amended after measuring, because the first draft of the spec asked for something unreachable.*
The original scenario required the two rejections to carry "the same status and the same body",
by analogy with the API requirement in `product-catalog` that does hold — there the body is a
fixed JSON object. Against the page it does not, and the fix belongs in the spec rather than in
the code:

- Next injects `self.__next_r="…"` into every response, a fresh random per request. Two requests
  for the *same* URL therefore differ. Byte-equality of whole responses is not a property any page
  of this app can have, for any pair of requests.
- Next's flight payload echoes the route's own path segment — `"c":["","produtos","nao-e-um-identificador"]`
  against `"c":["","produtos","00000000-…"]`. That is the caller's own input reflected back, so it
  discloses nothing about whether a product exists; but it does mean the bytes differ.

Measured: the three cases were `14153`, `14181` and `14181` bytes raw and all differed, while with
the flight payload removed all three were `3574` bytes with the identical `sha256`. The rendered
document is byte-identical; only framework plumbing differs. The requirement now says the same
*page* is rendered and states why raw bytes are the wrong thing to compare, so the next reader does
not re-derive this.

### D4. No backend code changes at all

Stated explicitly, because the artifact rules ask where new backend code lands: it does not land
anywhere. No controller, no service, no repository, no DTO, no migration, no `packages/shared`
type, no `ConfigService` read. `ProductsController` keeps `ParseUUIDPipe` and keeps answering
`400`; `products.repository.ts` is not involved, because no lookup is reached for a malformed
identifier and none should be.

The single file whose behaviour changes is `apps/web/lib/catalog.ts`.

### D5. The public/admin boundary is untouched

No part of this change reads, writes or reasons about the auth cookie, and no code path reaches
`/api/admin`. The page fetches `GET /api/public/products/:id`, which is unauthenticated by
definition, through the same `/api/:path*` rewrite the browser uses — so the request carries
whatever a public request carries and nothing more. The extra `400` this change learns to accept
is a body-less rejection from `ParseUUIDPipe`, so it introduces no new response parsing and no path
by which any field reaches the page that `product-catalog`'s whitelist did not already allow: a
not-found page renders no product data at all.

## Risks / Trade-offs

- **The `400`-means-malformed assumption is a coupling, not a law.** It holds because the route
  has exactly one input. If `GET /api/public/products/:id` ever gains a query parameter whose
  validation can fail, a `400` stops meaning "bad identifier" and this code would call the result
  "not found" — silently, since a `404` is a perfectly plausible answer. → The assumption is
  named in a code comment and a test that says why `400` means what it means here, so the change
  that adds a parameter to that route meets it. The test would still pass; the comment is the
  thing that has to be read. This is the one real cost of the approach and it is accepted
  knowingly.
- **A fault could still be mistaken for an empty catalog somewhere else.** This change fixes one
  route. `fetchCatalog`, the list page's fetcher, throws on every non-`2xx` and resolves to `[]`
  only for a genuinely empty catalog, so the list page does not have this bug — but nothing in the
  spec pins that, and this change does not add it. → Out of scope by proposal; noted so it is a
  known gap rather than an oversight.
- **Next's default not-found page is not pt-BR.** A visitor following a stale link gets an
  English-language, unbranded page. Better than a `500`, and still wrong for this app. → Named as
  a non-goal in the proposal so it becomes its own change rather than a rider on this one.

## Migration Plan

None. No stored data, no schema, no deploy ordering, no environment variable, and no API contract
changes. The change ships when `apps/web` ships, and rolling it back is reverting one function —
the API never depended on it either way.

## Open Questions

- When does the pt-BR not-found page land? Deferrable: it changes page chrome, not which status a
  URL gets, so it neither alters these specs nor the approach or tasks here.
