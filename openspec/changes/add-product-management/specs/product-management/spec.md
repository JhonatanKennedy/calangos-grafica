# Spec Delta

## Purpose

Defines the admin's contract over products: what registering one requires, what the admin is told
back, how publication is turned on and off, and what removing one means.

## ADDED Requirements

### Requirement: The admin product response names exactly the fields it returns

Every product returned under `/api/admin/products` SHALL contain exactly these fields and no
others: `id`, `name`, `description`, `price`, `photoUrl`, `quantity`, `category`, `published`,
`createdAt`, `updatedAt`.

This SHALL be enforced as an explicit field whitelist, not as a query projection whose correctness
depends on future edits, so that a column added to the model later does not reach this surface
until it is named here.

`published`, `createdAt` and `updatedAt` are admin-only and SHALL NOT appear on the public surface.
The public whitelist named by the `product-catalog` capability is unchanged by this change.

#### Scenario: A listed product carries exactly the named fields

- **WHEN** `GET /api/admin/products` returns at least one product
- **THEN** the keys of each returned product are exactly `id`, `name`, `description`, `price`,
  `photoUrl`, `quantity`, `category`, `published`, `createdAt`, `updatedAt`

#### Scenario: A retrieved product carries exactly the named fields

- **WHEN** `GET /api/admin/products/:id` returns a product
- **THEN** the keys of the returned product are exactly the ten named fields

#### Scenario: The admin fields stay off the public surface

- **WHEN** any product is returned by a route under `/api/public/products`
- **THEN** its keys are exactly the seven named by the `product-catalog` capability, and include no
  `published`, `createdAt` or `updatedAt`

### Requirement: The admin sees every product, published or not

`GET /api/admin/products` SHALL return every stored product regardless of publication state,
ordered by `name` ascending. This is the one admin route whose answer deliberately differs from its
public counterpart, which sees published products only.

#### Scenario: Unpublished products are listed

- **WHEN** `GET /api/admin/products` is requested and the database holds an unpublished product
- **THEN** that product appears in the response

#### Scenario: No product is hidden

- **WHEN** `GET /api/admin/products` is requested
- **THEN** every stored product appears, and the response is ordered by `name` ascending

#### Scenario: An empty catalogue is not an error

- **WHEN** `GET /api/admin/products` is requested and no product is stored
- **THEN** the response is `200` and its body is an empty list

### Requirement: A product can be registered

`POST /api/admin/products` SHALL create a product from a valid body and answer `201` with the
created product in the admin response shape. A product without a publication state given SHALL be
created unpublished, so that registering one never publishes it as a side effect.

#### Scenario: A valid product is created

- **WHEN** `POST /api/admin/products` is requested with a valid body
- **THEN** the response is `201`, and its body is the created product in the admin response shape

#### Scenario: The created product is listed afterwards

- **WHEN** a product is created and `GET /api/admin/products` is then requested
- **THEN** the created product appears in the list

#### Scenario: A product is created unpublished by default

- **WHEN** `POST /api/admin/products` is requested with a valid body that omits the publication state
- **THEN** the created product's `published` is `false`

#### Scenario: A created unpublished product is not public

- **WHEN** a product is created without a publication state, and `GET /api/public/products` is then
  requested
- **THEN** the created product does not appear in the public catalogue

### Requirement: A product can be changed, including its publication state

`PATCH /api/admin/products/:id` SHALL apply the fields present in the body and leave the fields
absent from it unchanged. Applying the publication state SHALL be a state transition owned by the
service, not a field written straight through by the controller.

Turning publication on SHALL make the product visible on the public surface. Turning it off SHALL
make it invisible again, including by its own identifier.

#### Scenario: A present field is applied and an absent one is left alone

- **WHEN** `PATCH /api/admin/products/:id` is requested with `{ "name": "…" }` only
- **THEN** the product's name changes, and its price, quantity, category and publication state are
  unchanged

#### Scenario: Publishing makes a product public

- **WHEN** an unpublished product's publication state is set to true, and `GET /api/public/products`
  is then requested
- **THEN** that product appears in the public catalogue

#### Scenario: Unpublishing makes a product private again

- **WHEN** a published product's publication state is set to false
- **THEN** it no longer appears in the public catalogue, and
  `GET /api/public/products/:id` for it answers `404`

#### Scenario: Updating an unknown identifier is not found

- **WHEN** `PATCH /api/admin/products/:id` is requested with an identifier belonging to no product
- **THEN** the response is `404`

### Requirement: A product can be removed

`DELETE /api/admin/products/:id` SHALL remove the product. Afterwards it SHALL appear in neither
the admin list nor the public catalogue.

#### Scenario: A product is removed

- **WHEN** `DELETE /api/admin/products/:id` is requested for a stored product
- **THEN** the response is a success status, and the product no longer appears in
  `GET /api/admin/products`

#### Scenario: A removed product is gone from the public surface

- **WHEN** a published product is removed
- **THEN** `GET /api/public/products/:id` for it answers `404`, and it is absent from the public list

#### Scenario: Removing an unknown identifier is not found

- **WHEN** `DELETE /api/admin/products/:id` is requested with an identifier belonging to no product
- **THEN** the response is `404`

### Requirement: Every write is validated before it is applied

Every write to `/api/admin/products` SHALL be rejected with `400` when its body violates the
contract, and a rejected write SHALL change nothing. The contract SHALL require a name, a price, a
whole non-negative quantity and a category, and SHALL accept an absent description and an absent
photo. A field the contract does not name SHALL be rejected rather than ignored.

#### Scenario: A missing required field is rejected

- **WHEN** `POST /api/admin/products` is requested with no name
- **THEN** the response is `400`

#### Scenario: A rejected write changes nothing

- **WHEN** `POST /api/admin/products` is requested with a body that violates the contract
- **THEN** the response is `400`, and the admin product list is unchanged

#### Scenario: A negative quantity is rejected

- **WHEN** `POST /api/admin/products` is requested with a quantity of `-1`
- **THEN** the response is `400`

#### Scenario: A fractional quantity is rejected

- **WHEN** `POST /api/admin/products` is requested with a quantity that is not a whole number
- **THEN** the response is `400`

#### Scenario: A malformed price is rejected

- **WHEN** `POST /api/admin/products` is requested with a price that is not a decimal figure with at
  most two fraction digits
- **THEN** the response is `400`

#### Scenario: A field outside the contract is rejected

- **WHEN** `POST /api/admin/products` is requested with a body carrying a field the contract does
  not name
- **THEN** the response is `400` rather than a silently ignored field

#### Scenario: An unknown identifier is a bad request, not a lookup

- **WHEN** `PATCH /api/admin/products/:id` is requested with an identifier that is not a
  well-formed product identifier
- **THEN** the response is `400`, and nothing is looked up

### Requirement: Price is stored data and is never computed

The price the admin supplies SHALL be stored as given and returned unchanged. The admin surface
SHALL NOT compute, discount, convert or derive a price, and SHALL NOT add any monetary field that
is not stored on the product.

The price SHALL cross the wire as a decimal string — for example `"12.50"` — in both directions,
so that a JSON number cannot misrepresent the stored value.

#### Scenario: The price is returned as it was stored

- **WHEN** a product whose stored price is `12.50` is returned by an admin route
- **THEN** its `price` is the string `"12.50"`

#### Scenario: A price survives being set and read back

- **WHEN** a product's price is set to `"12.50"` and the product is then retrieved
- **THEN** its `price` is the string `"12.50"`, character for character

#### Scenario: No derived monetary field appears

- **WHEN** any product is returned by an admin route
- **THEN** the response contains no monetary field other than the stored `price`
