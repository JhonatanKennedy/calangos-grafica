# catalog-pages Specification

## Purpose
Defines what the public catalog's HTML routes do, as distinct from what the API underneath them
does: which addresses a visitor is told do not exist, and which failures are allowed to stay
visible rather than being dressed up as an empty page.

## Requirements

### Requirement: A product address with no product behind it is answered as not found

The catalog page at `/produtos/:id` SHALL answer `404` whenever no product can be shown at that
address. That covers an identifier naming no published product and an identifier that is not a
well-formed product identifier at all, and the two SHALL be answered identically: the same status,
and the same not-found page. Neither a visitor nor a crawler SHALL be able to tell from what it
receives which of the two it was.

*Identically* means the document a visitor receives, not the raw bytes of the response. Next
injects a fresh per-request identifier into every response it serves and echoes the request's own
path segment in its flight payload, so the bytes differ between any two requests — including two
requests for the same URL. What must not differ is anything a reader could use to learn whether a
product exists at that address.

#### Scenario: An identifier that names no product is not found

- **WHEN** `/produtos/:id` is requested with an identifier belonging to no product
- **THEN** the response is `404`

#### Scenario: An unpublished product is not found

- **WHEN** `/produtos/:id` is requested with the identifier of a product that is not published
- **THEN** the response is `404`

#### Scenario: A malformed identifier is not found rather than an error

- **WHEN** `/produtos/nao-e-um-identificador` is requested
- **THEN** the response is `404`

#### Scenario: The two rejections are indistinguishable

- **WHEN** `/produtos/nao-e-um-identificador` is requested, and so is `/produtos/:id` for an
  identifier belonging to no product
- **THEN** both responses carry the same status, and render the same not-found document

### Requirement: A fault is never answered as not found

When the catalog API cannot answer for a product — because it reported a fault, or because it
could not be reached at all — the page SHALL NOT answer `404`, and SHALL NOT render an empty or
partial catalog in its place. A fault SHALL stay visible as a fault, so that a catalog which is
broken cannot be mistaken for one that is merely empty.

#### Scenario: A server fault is not a not-found page

- **WHEN** the catalog API answers the product request with `500`
- **THEN** the page response is not `404`

#### Scenario: An unreachable API is not a not-found page

- **WHEN** the catalog API cannot be reached at all
- **THEN** the page response is not `404`
