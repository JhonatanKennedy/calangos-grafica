# Spec Delta

## Purpose

Defines how the public catalog describes itself to search engines and link previews: page metadata,
Open Graph cards, structured data, the sitemap and robots rules, and the absolute origin those
documents are built from.

## ADDED Requirements

### Requirement: The catalog home describes itself

The page at `/` SHALL emit a title of the form `Catálogo de produtos — Calangos Gráfica`, a
description naming the shop and its catalogue, and a canonical URL for `/`. It SHALL expose the
same title and description as Open Graph and Twitter values, with a `summary_large_image` card.

#### Scenario: Home metadata
- **WHEN** a crawler requests `/`
- **THEN** the document contains the catalog title, the catalog description, a canonical link to
  `/`, and Open Graph values that match them

#### Scenario: Site suffix
- **WHEN** any public page emits a title
- **THEN** titles longer than the site name end with ` — Calangos Gráfica`, and a title that is
  already the full site name is not suffixed twice

### Requirement: Each product page describes that product

The page at `/produtos/:id` SHALL emit a title containing the product's `name`, a description
derived from the product's stored `description` (falling back to a sentence naming its `name` and
`category` when the description is absent or empty), a canonical URL for that product, and Open
Graph values matching the title and description. The metadata SHALL be built from exactly the
public fields `id`, `name`, `description`, `category`, `price`, `photoUrl` and `quantity`; no
admin-only field SHALL be read or emitted.

#### Scenario: Product with a description
- **WHEN** a crawler requests a published product that has a description
- **THEN** the document title contains the product name, the meta description contains the stored
  description, and the canonical URL points at that product's address

#### Scenario: Product without a description
- **WHEN** a published product has `description` set to `null`
- **THEN** the meta description is a sentence naming the product's `name` and `category` rather
  than an empty value

#### Scenario: Product that does not exist publicly
- **WHEN** the requested identifier names no published product
- **THEN** the response is a `404` and its metadata marks the page as not indexable

### Requirement: Shared links render a card

The catalog home and every product page SHALL expose an Open Graph image at an absolute URL,
generated in the shop's proof-sheet identity. A product's card SHALL carry its `name`, `category`
and stored `price`. Every page SHALL declare Open Graph `title`, `description`, `site_name` and
`locale` (`pt_BR`).

#### Scenario: Product preview
- **WHEN** a product URL is shared in a client that reads Open Graph tags
- **THEN** the preview shows the product name, its category and price, and the generated card image

#### Scenario: Catalog preview
- **WHEN** the catalog URL is shared in a client that reads Open Graph tags
- **THEN** the preview shows the shop name and catalogue description with the generated card image

### Requirement: Product pages emit structured data

Each product page SHALL emit one JSON-LD document of type `Product` containing `name`, `category`,
`description` when present, `image` when `photoUrl` is present, and an `Offer` with `price` equal
to the stored price string, `priceCurrency` `BRL`, `availability` `InStock` when `quantity` is
greater than zero and `OutOfStock` otherwise, and the product's canonical `url`. The document SHALL
NOT compute, discount, or convert the price, and SHALL NOT invent ratings, stock counts or review
data.

#### Scenario: Available product
- **WHEN** a product with `quantity` 40 and price `"12.50"` is served
- **THEN** its JSON-LD reports `price` `"12.50"`, currency `BRL`, and availability `InStock`

#### Scenario: Out-of-stock product
- **WHEN** a product has `quantity` 0 or lower
- **THEN** its JSON-LD reports availability `OutOfStock`

#### Scenario: Description containing markup
- **WHEN** a stored description contains characters that could close a script element
- **THEN** the emitted JSON-LD remains a single valid script payload and the page still renders

### Requirement: The sitemap lists public pages only

`/sitemap.xml` SHALL list the catalog home and one absolute URL per published product, and SHALL
NOT list the admin or any product that is not published. It SHALL obtain its product list from the
public catalog endpoint, not from the admin surface.

#### Scenario: Published catalogue
- **WHEN** the sitemap is requested and three products are published
- **THEN** it contains the home URL and those three product URLs under the configured origin

#### Scenario: Draft product
- **WHEN** a product is not published
- **THEN** its URL does not appear in the sitemap

#### Scenario: Catalog API unavailable
- **WHEN** the catalog API cannot answer
- **THEN** the sitemap answers with an error rather than an empty list, so an outage is not
  published as an empty catalogue

### Requirement: Robots rules protect the admin

`/robots.txt` SHALL allow the public catalog, disallow `/admin` and `/api`, and reference the
sitemap at an absolute URL. The admin area SHALL continue to emit `noindex, nofollow` metadata.

#### Scenario: Robots document
- **WHEN** a crawler requests `/robots.txt`
- **THEN** it receives `Allow: /`, `Disallow: /admin`, `Disallow: /api`, and a `Sitemap:` line

#### Scenario: Admin page
- **WHEN** the admin HTML is fetched
- **THEN** its metadata instructs crawlers not to index or follow it

### Requirement: Absolute URLs come from configuration

Every absolute URL emitted by metadata, the sitemap, robots and structured data SHALL be built from
the `SITE_URL` configuration value. When it is absent or is not a valid absolute `http`/`https` URL,
the app SHALL fall back to the documented local default rather than emit a malformed or relative
canonical URL.

#### Scenario: Configured origin
- **WHEN** `SITE_URL` is `https://catalogo.example.com`
- **THEN** canonical links, Open Graph images, sitemap entries and JSON-LD URLs use that origin

#### Scenario: Unset origin
- **WHEN** `SITE_URL` is unset
- **THEN** the app uses its documented local default and still emits absolute URLs

### Requirement: An API fault never becomes a missing product

When metadata or a card cannot be produced because the catalog API failed, the response SHALL
remain a fault rather than being presented as a `404` or as a product without facts. The existing
rule that a fault stays visible applies to these documents too.

#### Scenario: API failure while resolving product metadata
- **WHEN** the catalog API returns a server error for a product
- **THEN** the page answers with an error rather than rendering a not-found page

#### Scenario: API failure while rendering a card
- **WHEN** the catalog API is unreachable for a product card
- **THEN** the card request fails visibly rather than returning a card for a different product
