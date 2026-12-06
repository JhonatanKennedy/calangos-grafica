# Spec Delta

## MODIFIED Requirements

### Requirement: The unauthenticated surface is explicit

The application SHALL expose under `/api/public` exactly the routes that this repository's specs
name, and no others. Today those are `GET /api/public/health`, named by the `workspace-toolchain`
capability, and `GET /api/public/products` and `GET /api/public/products/:id`, named by the
`product-catalog` capability. Every route under `/api/public` SHALL be read-only: it SHALL return
data and SHALL NOT create, change or remove any. Every route under `/api/admin` SHALL require a
valid session, as the `admin-auth` capability defines, and SHALL answer `401` without one.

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

- **WHEN** any path under `/api/admin` is requested with no session, other than the one route that
  establishes a session
- **THEN** the response is `401`, because the prefix is now protected by the guard rather than
  empty
