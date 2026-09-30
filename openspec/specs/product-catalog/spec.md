# product-catalog Specification

## Purpose
Defines the public, unauthenticated product catalog: which products a visitor can see, the exact
fields those products expose, and how a visitor browses and opens them.

## Requirements

### Requirement: The catalog exposes only published products

Both catalog routes SHALL serve published products only, and SHALL require no credentials. A
product that has not been published SHALL be invisible on this surface: absent from the list, and
indistinguishable from a product that does not exist when it is requested by its identifier.

#### Scenario: A published product is listed

- **WHEN** `GET /api/public/products` is requested
- **THEN** every published product appears in the response

#### Scenario: An unpublished product is not listed

- **WHEN** `GET /api/public/products` is requested and the database holds an unpublished product
- **THEN** that product does not appear in the response, and the response is still `200`

#### Scenario: An unpublished product is indistinguishable from a missing one

- **WHEN** `GET /api/public/products/:id` is requested for an unpublished product, and again for an
  identifier that belongs to no product
- **THEN** both responses are `404` with the same status and the same body

#### Scenario: No credentials are required

- **WHEN** either catalog route is requested with no cookie and no authorization header
- **THEN** the response is `200`

#### Scenario: An empty catalog is not an error

- **WHEN** `GET /api/public/products` is requested and no product is published
- **THEN** the response is `200` and its body is an empty list

### Requirement: The public product response names exactly the fields it returns

Every product returned under `/api/public/products` SHALL contain exactly these fields and no
others: `id`, `name`, `description`, `price`, `photoUrl`, `quantity`, `category`.

This list SHALL be enforced as an explicit field whitelist, not as a query projection whose
correctness depends on future edits. Nothing outside the list — in particular not `published`,
`createdAt` or `updatedAt` — SHALL appear in a public response, and a field added to the product
model later SHALL NOT reach this surface until it is added to this list.

#### Scenario: A listed product carries exactly the named fields

- **WHEN** `GET /api/public/products` returns at least one product
- **THEN** the keys of each returned product are exactly `id`, `name`, `description`, `price`,
  `photoUrl`, `quantity`, `category`

#### Scenario: A retrieved product carries exactly the named fields

- **WHEN** `GET /api/public/products/:id` returns a product
- **THEN** the keys of the returned product are exactly `id`, `name`, `description`, `price`,
  `photoUrl`, `quantity`, `category`

#### Scenario: Publication state and timestamps do not leak

- **WHEN** any product is returned by either catalog route
- **THEN** the response body contains no `published`, `createdAt` or `updatedAt` key, at any depth

#### Scenario: An optional field may be absent

- **WHEN** a product has no description or no photo, so that the stored value is null
- **THEN** the key is still present, with a null value, and no other key is added

### Requirement: Price is stored data and is never computed

`price` SHALL be the value stored on the product, returned unchanged. The catalog SHALL NOT
compute, discount, convert, or derive a price, and SHALL NOT add any monetary field that is not
stored on the product.

`price` SHALL be serialized as a decimal string — for example `"12.50"` — so that a JSON number
cannot misrepresent the stored value.

#### Scenario: The stored price is returned unchanged

- **WHEN** a product whose stored price is `12.50` is returned by either catalog route
- **THEN** its `price` is the string `"12.50"`

#### Scenario: Repeated requests return the identical price

- **WHEN** the same product is requested twice
- **THEN** both responses carry the same `price`, character for character

#### Scenario: No derived monetary field appears

- **WHEN** any product is returned by either catalog route
- **THEN** the response contains no monetary field other than the stored `price`

### Requirement: The catalog list is ordered by product name

`GET /api/public/products` SHALL return its products ordered by `name`, ascending, so that the
same catalog is presented in the same order to every visitor.

#### Scenario: Products come back in name order

- **WHEN** `GET /api/public/products` is requested and published products exist
- **THEN** the returned products are ordered by `name`, ascending

#### Scenario: The order does not vary between requests

- **WHEN** the same catalog is requested twice
- **THEN** both responses list the products in the same order

### Requirement: The catalog can be filtered by category

`GET /api/public/products` SHALL accept an optional `category` parameter. When it is present, only
published products whose category equals it exactly SHALL be returned. When it is absent, every
published product SHALL be returned. A category that matches nothing SHALL produce an empty list,
not an error.

#### Scenario: A category narrows the list

- **WHEN** `GET /api/public/products?category=cartoes` is requested
- **THEN** every returned product has the category `cartoes`, and no other published product is
  returned

#### Scenario: Omitting the category returns everything published

- **WHEN** `GET /api/public/products` is requested with no `category` parameter
- **THEN** every published product is returned

#### Scenario: A category that matches nothing is empty, not an error

- **WHEN** `GET /api/public/products?category=nao-existe` is requested
- **THEN** the response is `200` and its body is an empty list

#### Scenario: Filtering does not reveal unpublished products

- **WHEN** `GET /api/public/products?category=cartoes` is requested and an unpublished product has
  the category `cartoes`
- **THEN** that product does not appear in the response

### Requirement: A product is retrieved by its identifier

`GET /api/public/products/:id` SHALL return the single published product with that identifier. An
identifier that matches no published product SHALL produce `404`. An identifier that is not a
valid product identifier SHALL be rejected as a bad request before any lookup runs.

#### Scenario: A published product is retrieved

- **WHEN** `GET /api/public/products/:id` is requested with the identifier of a published product
- **THEN** the response is `200` and its body is that product

#### Scenario: An unknown identifier is not found

- **WHEN** `GET /api/public/products/:id` is requested with an identifier belonging to no product
- **THEN** the response is `404`

#### Scenario: A malformed identifier is rejected

- **WHEN** `GET /api/public/products/nao-e-um-identificador` is requested
- **THEN** the response is `400`
