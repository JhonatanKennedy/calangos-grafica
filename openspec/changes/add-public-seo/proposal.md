# Proposal

## Why

The public catalog is server-rendered, so crawlers already receive real product names, descriptions
and prices — but every page carries the same generic title and description, product pages have no
Open Graph data, there is no sitemap, and no page emits structured data. That is a search-ranking
and link-preview gap with a direct product cost: links shared through WhatsApp — the channel this
catalog hands purchases to — currently unfurl as a bare URL.

## What Changes

- The layout gains a title template, a site-wide description, `metadataBase`, Open Graph and
  Twitter card defaults.
- The catalog home exports its own title, description and canonical URL.
- Each product page exports per-product metadata: title from `name`, description from
  `description` (or a composed fallback), canonical URL, and Open Graph fields.
- A generated Open Graph card exists for the catalog and for each product, drawn in the existing
  proof-sheet identity.
- Product pages emit schema.org `Product` JSON-LD built from the fields the public API already
  returns.
- `/sitemap.xml` lists the home page and every published product; `/robots.txt` allows the public
  catalog, disallows `/admin` and `/api`, and points at the sitemap.
- A new optional `SITE_URL` environment variable supplies the absolute origin that metadata, the
  sitemap and JSON-LD URLs are built from. It defaults to the local web address.

No API endpoint changes. The change reads two existing public endpoints:
`GET /api/public/products` (home, sitemap, Open Graph cards) and `GET /api/public/products/:id`
(product metadata and card), both under `/api/public`.

## Non-goals

- No new API fields, routes, or query parameters.
- No changes to the public/admin boundary; `/admin` stays excluded from indexing and keeps its
  existing `noindex` metadata.
- No analytics, tracking, search-console integration, or performance work beyond the metadata the
  pages already render on the server.
- No internationalization: the site is pt-BR only, so no hreflang or locale routing.
- No product reviews, ratings, or any structured-data property the product model does not store.
- No new dependency. The Open Graph images use `next/og`, shipped with Next.js.

## Capabilities

### New Capabilities

- `public-seo`: the metadata, structured data, Open Graph images, sitemap and robots rules of the
  public catalog surface, and the fields each is built from.

### Modified Capabilities

None. `product-catalog` and `catalog-pages` describe API and routing behavior, neither of which
changes.

## Impact

- `apps/web`: root layout, catalog page, product page, new metadata routes (`sitemap.ts`,
  `robots.ts`, Open Graph images), new pure helpers under `lib/` with unit tests, one new
  presentational card component.
- Configuration: one new optional server variable, `SITE_URL`, documented in `.env.example`.
- API and database: untouched.
- Public product fields used: exactly `id`, `name`, `description`, `price`, `photoUrl`, `quantity`
  and `category` — the existing public whitelist. No admin-only field is referenced, and
  `published`, `createdAt` and `updatedAt` remain absent from everything the public surface emits.
