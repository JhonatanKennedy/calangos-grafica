# Spec Delta

## Purpose

Defines how the public catalog and admin console run in production: a single public origin, the
split between build-time and runtime configuration, how the application reaches Neon, how
migrations and the initial admin account are run, and the limits that keep the deployment inside
free tiers.

## ADDED Requirements

### Requirement: One public origin

Production SHALL expose the web application and the API under a single public hostname. Browser
requests to `/api/*` SHALL be forwarded by the web application to the API, so the browser never
addresses the API's own hostname. The admin session cookie SHALL remain host-only for the public
hostname and SHALL keep its existing attributes: `HttpOnly`, `Secure`, `SameSite=Lax`,
`Path=/api/admin`.

#### Scenario: Catalog request through the public origin

- **WHEN** a visitor requests `/api/public/products` on the public hostname
- **THEN** the response is produced by the API and is returned to the browser from the same public
  origin, with no redirect to another host

#### Scenario: Admin session stays first-party

- **WHEN** the admin signs in through the public hostname
- **THEN** the browser stores a host-only cookie for that hostname and sends it only on
  `/api/admin/*` requests to that same hostname

#### Scenario: API hostname is not browser-facing

- **WHEN** the public pages render
- **THEN** no browser request addresses the API's Cloud Run hostname directly

### Requirement: Build-time and runtime configuration are separated

The web image SHALL receive the API origin at build time, because it is compiled into the
`/api/:path*` routing. The public site origin and the contact settings SHALL be supplied at
runtime, so changing them does not require rebuilding the image.

#### Scenario: API origin changes

- **WHEN** the API is redeployed at a different origin
- **THEN** a new web image built with that origin is required for `/api/*` requests to reach it

#### Scenario: Public origin changes

- **WHEN** only `SITE_URL` changes
- **THEN** canonical links, Open Graph URLs, the sitemap and structured data use the new value
  after a new revision starts, without rebuilding the web image

### Requirement: Runtime and migration database connections are distinct

The running API SHALL connect through the pooled Neon endpoint supplied in `DATABASE_URL`.
Prisma CLI commands SHALL prefer `DIRECT_DATABASE_URL` when it is set, so migrations and
introspection use the direct endpoint rather than the pooler. The application SHALL NOT read
`DIRECT_DATABASE_URL` at runtime.

#### Scenario: Migrations use the direct endpoint

- **WHEN** `DIRECT_DATABASE_URL` is set and a Prisma migration command runs
- **THEN** that command connects to the direct endpoint while the running API still uses
  `DATABASE_URL`

#### Scenario: No direct endpoint configured

- **WHEN** `DIRECT_DATABASE_URL` is unset
- **THEN** Prisma CLI commands fall back to `DATABASE_URL`, as they do in local development

### Requirement: The database pool is bounded per instance

The API SHALL cap its per-instance connection pool at `DATABASE_POOL_MAX`, defaulting to five
when the variable is unset or empty. A value that is not a positive whole number SHALL be refused
at startup with an error that names the variable.

#### Scenario: Default pool bound

- **WHEN** the API starts with `DATABASE_POOL_MAX` unset
- **THEN** each instance opens at most five database connections

#### Scenario: Invalid pool bound

- **WHEN** the API starts with `DATABASE_POOL_MAX` set to a zero, negative, fractional or
  non-numeric value
- **THEN** startup fails and the error names `DATABASE_POOL_MAX`

### Requirement: Production seed can omit example products

The seed SHALL accept `SEED_PRODUCTS`. When it is exactly `false`, the seed SHALL create or keep
the admin account and SHALL NOT insert or modify any product. When it is unset or any other value,
the seed SHALL keep its current behaviour of upserting the example catalog.

#### Scenario: Admin-only production seed

- **WHEN** the seed runs with `SEED_PRODUCTS=false`
- **THEN** the admin account is ensured and the product table is left untouched

#### Scenario: Development seed unchanged

- **WHEN** the seed runs without `SEED_PRODUCTS`
- **THEN** the example products are upserted as they are today

### Requirement: Production secrets are supplied by the platform

`JWT_SECRET` SHALL be supplied to the API as a secret from Secret Manager, not as a plain
environment variable committed to the repository and not baked into the image. The admin
username and password SHALL be provided only to the seed command. The database credentials and
all other secrets SHALL be absent from the images and from version control.

#### Scenario: Missing signing key

- **WHEN** a production revision starts without `JWT_SECRET`
- **THEN** the API refuses to start rather than signing sessions with an unset key

#### Scenario: Admin credentials are not runtime configuration

- **WHEN** the API serves requests
- **THEN** it reads neither the admin username nor the admin password

### Requirement: Deployment stays inside free tiers

The production services SHALL run with zero minimum instances and a bounded maximum instance
count, SHALL use Neon's free plan, and SHALL NOT provision Cloud SQL or any other always-on
paid resource. The deployment procedure SHALL document the free-tier limits and the guardrails
that keep usage inside them.

#### Scenario: Idle shop

- **WHEN** no request arrives for a sustained period
- **THEN** both Cloud Run services scale to zero and the Neon compute suspends

#### Scenario: Bounded scale-out

- **WHEN** traffic rises
- **THEN** each service stops at its configured maximum instance count rather than scaling without
  bound

### Requirement: A deployed environment is verifiable end to end

After the procedure completes, the public catalog, a published product page, the sitemap, the
robots document and the admin sign-in SHALL work on the public hostname using only the documented
configuration and the seeded admin account.

#### Scenario: Post-deploy check

- **WHEN** the operator follows the runbook's verification steps
- **THEN** the home page lists published products, a product page returns its metadata and
  structured data, `/sitemap.xml` lists published products, `/robots.txt` disallows `/admin` and
  `/api`, and the admin can sign in and reach `/admin`
