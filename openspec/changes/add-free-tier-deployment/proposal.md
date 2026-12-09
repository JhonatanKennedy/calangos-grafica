# Proposal

## Why

The repository is deployable only in the abstract: it documents Cloud SQL and a Cloud SQL
connector, ships no container images, and has no procedure for migrating or seeding a managed
database. The shop needs a repeatable deployment that stays inside free tiers — Cloud Run for both
services and Neon for Postgres — so it can run without a monthly bill.

## What Changes

- Run the existing web app and API as two Cloud Run services in one GCP project. The browser
  reaches the API only through the web service's existing `/api/:path*` rewrite, so the public
  site keeps a single origin and the admin session cookie stays first-party. No Cloudflare Worker
  is added: the rewrite already provides the same-origin routing the Worker would have duplicated.
- Add container builds for both apps (`deploy/api.Dockerfile`, `deploy/web.Dockerfile`) and a
  root `.dockerignore`. The web image is built with `API_ORIGIN` (the API's Cloud Run URL); the
  public `SITE_URL` stays a runtime variable.
- Add a Cloud Build configuration that produces both images in Artifact Registry, and a
  step-by-step deployment runbook in `docs/deploy.md`: Neon project, secrets, migrations, seed,
  Cloud Run services, verification, and free-tier guardrails.
- Read the Neon pooled endpoint at runtime and, when `DIRECT_DATABASE_URL` is set, use it for
  Prisma CLI commands so migrations never run through PgBouncer.
- Bound the per-instance database pool with an optional `DATABASE_POOL_MAX` (default 5), validated
  at startup, so a scale-out cannot exhaust Neon's connection limit.
- Let the production seed create only the admin account (`SEED_PRODUCTS=false`); the default
  keeps seeding the example catalog for local development.
- Update `CLAUDE.md` to replace the Cloud SQL deploy constraints with the Neon/Cloud Run
  free-tier topology.

No HTTP endpoint is added, removed, or modified. Every existing route keeps its current prefix:
the public catalog under `/api/public/*`, the admin surface under `/api/admin/*`. No product field
is added, so the public field whitelist is unchanged. No dependency is added.

## Capabilities

### New Capabilities

- `production-deployment`: how production is assembled and configured — one public origin across
  two Cloud Run services, build-time versus runtime configuration, Neon connection handling,
  bounded pools, migration and seed procedure, secret handling, and free-tier limits.

### Modified Capabilities

None. `workspace-toolchain` already requires one origin in production and local Postgres to match
the production major version; this change satisfies both rather than changing them. The Neon
project is created on Postgres 16 to keep that parity with `docker-compose.yml`.

## Impact

- **Affected code**: `apps/web/next.config.ts` (conditional standalone output and tracing root),
  `apps/api/prisma.config.ts` (direct URL preference), `apps/api/src/prisma/` (pool bound),
  `apps/api/prisma/seed.mjs` (optional products), `.env.example`, `CLAUDE.md`.
- **New files**: `deploy/api.Dockerfile`, `deploy/web.Dockerfile`, `deploy/cloudbuild.yaml`,
  `.dockerignore`, `docs/deploy.md`.
- **Systems**: Google Cloud Run, Cloud Build, Artifact Registry, Secret Manager, Neon Postgres.
  Cloud SQL and its connector are no longer part of the target topology.
- **APIs and contracts**: unchanged; `apps/api/src/contracts.ts` and `apps/web/lib/contracts.ts`
  stay identical.
- **Dependencies**: none added. Both images use the repository's existing npm dependencies and
  the platform's Node 22 runtime.

## Non-goals

- A custom domain. The services start on their `*.run.app` hostnames; adding a domain later is a
  DNS/domain-mapping step and does not change this design.
- Cloudflare Workers hosting or routing. The measured free-tier CPU limit (10 ms) does not suit
  Next SSR plus `next/og` image rendering, and the existing rewrite already gives one origin.
- CI/CD automation, staging environments, blue/green deploys, or rollback orchestration.
- Observability, alerting, backups, or disaster recovery beyond the free-tier defaults.
- Moving production to Postgres 17, a paid Neon plan, or Cloud SQL.
- Changing any product, auth, or catalog behaviour.
