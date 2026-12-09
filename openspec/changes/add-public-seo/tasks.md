# Tasks

## 1. Origin and text helpers

- [x] 1.1 Add `apps/web/lib/site-url.ts` with a pure builder that normalizes a configured origin (trim, strip trailing slashes, require absolute `http`/`https`) and falls back to `http://localhost:3001`; add unit tests for a valid URL, a trailing slash, an unset value and a malformed value
- [x] 1.2 Add `apps/web/lib/seo.ts` exporting the site name, description normalization/truncation with a fallback, the product fallback sentence, and an absolute-URL joiner; add unit tests covering the character limit boundary, whitespace collapse, a description-less product and an already-absolute image URL

## 2. Structured data

- [x] 2.1 Add `apps/web/lib/structured-data.ts` mapping a `Product` plus canonical/image URLs to a schema.org `Product` object, with `price` stored unchanged, `BRL`, and `InStock`/`OutOfStock` at the `quantity > 0` boundary; add unit tests for an available product, zero, a negative count, a null description and a null photo
- [x] 2.2 Add JSON-LD serialization that escapes `<`, `>` and line separators; add a unit test asserting a description containing `</script>` cannot close the element
- [x] 2.3 Export the currency constant from `apps/web/lib/format-price.ts` and use it in both price formatting and structured data; verify existing `format-price` tests still pass

## 3. Metadata wiring

- [x] 3.1 Add `SITE_URL` to `.env.example` with production guidance; verify the documented value is what `lib/site-url.ts` reads
- [x] 3.2 Configure the root layout with `metadataBase`, the `%s — Calangos Gráfica` title template, catalog description and Open Graph/Twitter defaults; verify the admin layout keeps its own absolute title and `noindex` metadata
- [x] 3.3 Export catalog metadata from `apps/web/app/page.tsx` (title, description, canonical `/`, matching Open Graph values); verify the rendered HTML carries them
- [x] 3.4 Add `generateMetadata` to `apps/web/app/produtos/[id]/page.tsx` using a React `cache()`-wrapped product lookup shared with the page, with per-product title, description or fallback, canonical URL, Open Graph values and `noindex` for a missing product; verify a product page's HTML and that a missing identifier still answers `404`

## 4. Social cards

- [x] 4.1 Add the presentational `apps/web/components/OgCard/index.tsx` (1200×630 proof-sheet card: paper, ink, magenta accent, colour bar, title, meta line) used with the font bundled by `next/og`; verify it renders no external font fetch
- [x] 4.2 Add `apps/web/app/opengraph-image.tsx` for the catalog card and `apps/web/app/produtos/[id]/opengraph-image.tsx` for the product card (name, category, formatted price); verify both image routes answer `image/png` and that a product page's HTML points at its own card

## 5. Crawling documents

- [x] 5.1 Add `apps/web/app/sitemap.ts` listing `/` and every published product under `SITE_URL`, dynamic at request time via the public catalog; verify the XML lists published products, omits drafts, and does not run at build time
- [x] 5.2 Add `apps/web/app/robots.ts` allowing `/`, disallowing `/admin` and `/api`, and referencing the sitemap; verify the document's exact rules

## 6. Verification

- [x] 6.1 Render each product page's JSON-LD and verify the script is a single valid payload with the stored price and correct availability
- [x] 6.2 Run `npm run test -w apps/web`, `npm run lint` and `npm run build`; verify all pass and `/admin` still prerenders with its noindex metadata
