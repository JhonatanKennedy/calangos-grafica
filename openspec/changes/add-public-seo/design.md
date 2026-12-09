# Design

## Context

See `proposal.md` — Why. The constraints that shape the approach:

- The web app is Next.js 16 (`apps/web`) with public pages as Server Components. Both public
  routes are dynamic at request time because `requestOrigin()` reads request headers, which is
  also what keeps `next build` from needing a running API.
- Product data crosses the wire as the `Product` contract: `id`, `name`, `description`, `price`,
  `photoUrl`, `quantity`, `category`. `price` is a stored decimal string.
- The public surface has a committed visual identity (`apps/web/DESIGN.md`, "catálogo-prova"), and
  the admin is a separate, non-indexed surface.
- No new dependencies are approved. `next/og` and Next's metadata file conventions ship with
  Next.js.

## Goals / Non-Goals

**Goals:**

- Every public page carries a title, description, canonical URL and Open Graph values that
  describe that page, not the site.
- A shared link unfurls with a generated card in the shop's identity.
- Product pages expose machine-readable product facts that match what the page displays.
- Crawlers get a sitemap and robots rules that point at the public surface only.

**Non-Goals:**

- No runtime caching or ISR changes; pages stay dynamic as they are today.
- No internationalization, hreflang, or locale routing.
- No analytics or search-console verification.
- No visual changes to the rendered pages beyond the generated social cards.

## Decisions

### D1 — Use Next's metadata API, in the route that owns the data

Root `app/layout.tsx` holds `metadataBase`, the title template `%s — Calangos Gráfica`, the
default description, and Open Graph/Twitter defaults. `app/page.tsx` exports the catalog's own
title, description and canonical. `app/produtos/[id]/page.tsx` exports `generateMetadata`, which
fetches the product it is describing.

Alternative: a single site-wide metadata object. Rejected — it cannot produce per-product titles,
and that is the largest search gain in this change.

The admin layout's title becomes `{ absolute: ... }`. A plain string there would pass through the
root template and produce a doubled suffix.

### D2 — One fetch shared by metadata and page

`generateMetadata` and the page component both need the product. The page module wraps
`fetchProduct` in React's `cache()`, so the two calls resolve to one HTTP request within the same
render pass. The helper stays in the route module because it reads request headers through
`requestOrigin`.

### D3 — `SITE_URL` supplies the origin, with a validated fallback

Absolute URLs (canonical, Open Graph images, sitemap, JSON-LD, robots) are built by pure helpers in
`apps/web/lib/site-url.ts` from `process.env.SITE_URL`. Unset or malformed values fall back to
`http://localhost:3001`, the documented local address, so a missing variable produces a working
local site rather than `metadataBase` throwing during render. The variable is documented in
`.env.example`; production sets it to the public hostname.

Alternative: derive the origin from `Host` headers on every request. Rejected — metadata for a
canonical URL should not change with the host that happened to serve the request, and crawlers
resolve the sitemap independently of a page request.

### D4 — Generated social cards with `next/og`, one shared layout

`app/opengraph-image.tsx` renders the catalog card; `app/produtos/[id]/opengraph-image.tsx` renders
the product card from the product's `name`, `category` and formatted `price`. Both draw through one
presentational `OgCard` component (1200×630, offset paper, proof ink, magenta accent, colour bar),
so the two cards stay one identity.

Alternative: point `og:image` at `product.photoUrl`. Rejected — photos are optional and free text,
and a missing photo must not mean a link with no image. Alternative: a static site image only.
Rejected — a product link is the case worth previewing.

The cards use the font bundled with `next/og` rather than fetching one at request time; hierarchy
is carried by size and spacing, not by an unavailable bold weight.

### D5 — Dynamic sitemap, static robots

`app/sitemap.ts` reads the catalog through `requestOrigin()` plus `fetchCatalog`, so it lists
exactly what visitors can see and never runs during `next build`. It is explicitly dynamic for the
same reason the pages are. A catalog fault throws, which answers with an error rather than an empty
sitemap.

`app/robots.ts` needs no data: it allows `/`, disallows `/admin` and `/api`, and references the
sitemap under `SITE_URL`.

### D6 — Structured data as a pure value, serialized safely

`apps/web/lib/structured-data.ts` maps a `Product` to a schema.org `Product` object and serializes
it for a `<script type="application/ld+json">` element. Serialization escapes `<`, `>` and the
U+2028/U+2029 line separators, so a description containing `</script>` cannot terminate the
element early.

The mapper takes the canonical URL and the absolute image URL as inputs, which keeps the pure
function free of environment reads and makes it unit-testable without a request.

Availability is `InStock` when `quantity > 0` and `OutOfStock` otherwise — the same boundary the
existing stock rule uses for its zero case, but a simpler mapping because schema.org has no
"low stock".

### D7 — Pure helpers under `lib/`, presentation in components

Title/description/canonical logic lives in `apps/web/lib/seo.ts` (description normalization and
truncation, fallback sentence, absolute URL joining) and structured data in
`apps/web/lib/structured-data.ts`, each with unit tests beside it. Components and route files
receive values and render them, keeping the "components are presentational" rule. `OgCard` is
presentational and used only by the two image routes.

### Backend placement

This change adds no backend code. No controller, service, or repository is modified; the public
product endpoints and their whitelist are unchanged and are only read by server-side metadata and
sitemap code.

### Public / admin boundary

- Only the seven public `Product` fields are read; `published`, `createdAt` and `updatedAt` never
  reach metadata, cards, JSON-LD or the sitemap.
- The admin keeps `robots: { index: false, follow: false }` and gains a `Disallow: /admin` rule in
  `robots.txt` as defense in depth.
- Nothing in this change reads, sets, or forwards the auth cookie; no admin route or guard changes.

## Risks / Trade-offs

- **`SITE_URL` unset in production** → cards and canonicals point at `localhost`. Mitigated by
  documenting it in `.env.example` and by the deploy step setting it on the web service.
- **Metadata and page fetching twice** → a duplicate API request per product view. Mitigated by
  React `cache()` in the route module; behavior is unchanged if deduplication ever stops working.
- **Single bundled font weight in generated cards** → hierarchy cannot rely on bold. Mitigated by
  designing with scale, tracking and the colour bar.
- **Sitemap depends on the API at request time** → an API outage makes `/sitemap.xml` fail.
  Intended: an empty sitemap would tell crawlers the catalogue is empty.
- **Structured data drifting from the page** → both are built from the same `Product` value; if a
  field is later withheld from the public contract, metadata code stops compiling against it.
