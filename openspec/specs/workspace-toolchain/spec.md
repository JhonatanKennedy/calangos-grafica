# Workspace Toolchain

## Purpose

Defines the build, development, testing and database contract that every workspace inherits, so
the commands `CLAUDE.md` documents and the shared domain types behave identically no matter
which workspace you are standing in.

## Requirements

### Requirement: Root script surface

The repository root SHALL expose the scripts `dev`, `build`, `lint`, `test` and
`test:integration`, and each SHALL be runnable both from the root and scoped to a single
workspace. No workspace SHALL require a command that is not reachable through this surface.

#### Scenario: Development runs both applications

- **WHEN** a developer runs `npm run dev` from the repository root
- **THEN** both the API and the web application start, and neither exits on its own

#### Scenario: A workspace can be targeted in isolation

- **WHEN** a developer runs `npm run test -w apps/api`
- **THEN** only the API workspace's tests run

#### Scenario: Integration tests are reachable

- **WHEN** a developer runs `npm run test:integration` from the repository root
- **THEN** the integration suite runs against the database named by `TEST_DATABASE_URL`

#### Scenario: Linting covers every workspace

- **WHEN** a developer runs `npm run lint` from the repository root
- **THEN** every workspace is linted and the command fails if any workspace has a violation

### Requirement: Shared domain types have a single home

The `@calangos/shared` package SHALL be importable from both `apps/api` and `apps/web` as a
package specifier. Neither application SHALL define its own copy of a domain type that the
shared package exports.

#### Scenario: The web app imports a shared type

- **WHEN** `apps/web` imports a type the shared package exports
- **THEN** the import resolves through the package, not through a path alias reaching into
  another workspace's source tree

#### Scenario: The API imports the same type

- **WHEN** `apps/api` imports that same type
- **THEN** it resolves to the one declaration the web app sees, so the two cannot drift

#### Scenario: Both applications build from a clean checkout

- **WHEN** `npm run build` runs on a clean checkout with no prior build output
- **THEN** the shared package is built before its consumers and neither app fails to resolve it

### Requirement: Local Postgres matches the production major version

Local development SHALL run the same Postgres major version as production, with one named volume
holding the data, so that local and production behaviour do not diverge in ways that only appear
on deploy.

#### Scenario: Compose brings up the pinned version

- **WHEN** a developer runs `docker compose up -d`
- **THEN** a Postgres 16 instance accepts connections on `localhost:5432`

#### Scenario: Stopping preserves data

- **WHEN** a developer runs `docker compose down` and then `docker compose up -d`
- **THEN** rows written before the stop are still present

#### Scenario: Wiping is explicit

- **WHEN** a developer runs `docker compose down -v`
- **THEN** the data volume is removed and the next start provides an empty database

### Requirement: API and web share one origin in development

Local development SHALL present the API under the web application's origin at the `/api/*`
prefix, mirroring the production topology where both services sit behind one hostname, so that
first-party cookie behaviour is exercised from the first change that adds one.

#### Scenario: API requests resolve through the web origin

- **WHEN** a request is made to the web application's origin at `/api/public/health`
- **THEN** the API's health response is returned, with the request not appearing as cross-origin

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
