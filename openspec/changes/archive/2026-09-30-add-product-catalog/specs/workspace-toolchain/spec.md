# Spec Delta

## MODIFIED Requirements

### Requirement: The unauthenticated surface is explicit

The application SHALL expose under `/api/public` exactly the routes that this repository's specs
name, and no others. Today those are `GET /api/public/health`, named by the `workspace-toolchain`
capability, and `GET /api/public/products` and `GET /api/public/products/:id`, named by the
`product-catalog` capability. Every route under `/api/public` SHALL be read-only: it SHALL return
data and SHALL NOT create, change or remove any. No route SHALL exist under `/api/admin` until the
auth guard that protects that prefix is in place.

#### Scenario: Health is reachable without credentials

- **WHEN** `GET /api/public/health` is requested with no cookie and no authorization header
- **THEN** the response is `200` and its body contains no product fields

#### Scenario: Catalog routes are reachable without credentials

- **WHEN** `GET /api/public/products` is requested with no cookie and no authorization header
- **THEN** the response is `200`, and no cookie is set on it

#### Scenario: The public surface accepts no writes

- **WHEN** `POST /api/public/products` is requested
- **THEN** the response is `404`, and the catalog returned by `GET /api/public/products` afterwards
  is unchanged

#### Scenario: The admin prefix is not reachable

- **WHEN** any path under `/api/admin` is requested
- **THEN** the response is `404`, because no admin route has been added ahead of its guard
