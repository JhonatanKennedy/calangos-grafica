# Design

## Context

See `proposal.md` — Why. The constraints that shape this design:

- The web app already owns the single-origin topology: `apps/web/next.config.ts` rewrites
  `/api/:path*` onto `API_ORIGIN`, and `lib/request-origin.ts` makes server-side fetches travel
  through that same rewrite. Production only has to supply the right `API_ORIGIN`.
- The admin cookie is host-only, `Secure`, `SameSite=Lax`, `Path=/api/admin`. It survives only if
  the browser keeps talking to one hostname; it has no `Domain` attribute.
- Next rewrites are serialized into the build output, so the API origin is build-time
  configuration. `SITE_URL`, `WHATSAPP_PHONE` and `INSTAGRAM_HANDLE` are read while rendering, so
  they are runtime configuration.
- Prisma 7 reads its CLI datasource from `apps/api/prisma.config.ts`, and the runtime client is
  constructed in `PrismaService` with `@prisma/adapter-pg`, which accepts a `pg.PoolConfig`.
- Free-tier limits from the proposal: Cloud Run scales to zero but requires a billing account;
  Neon Free suspends after five idle minutes; Cloudflare Workers Free allows 10 ms CPU per
  invocation, which Next SSR plus `next/og` cannot reliably meet.

## Goals / Non-Goals

**Goals:**

- Repeatable production deployment with no always-on paid resource.
- Keep the public/admin boundary and the first-party cookie unchanged.
- Make the deploy sequence short enough to follow by hand from `docs/deploy.md`.
- Leave local development (`npm run dev`, `npm run build`, `npm start`) working as it does today.

**Non-Goals:**

- A custom domain, CDN, WAF, or Cloudflare in front of Cloud Run.
- Automatic scaling policy tuning beyond a bounded maximum.
- CI/CD, staging, or automated rollback.
- Changes to controllers, services, repositories, DTOs, or wire contracts.

## Decisions

### D1 — Both services run on Cloud Run; no Cloudflare Worker

The web app and the API each become a Cloud Run service. A Cloudflare Worker was considered for
the frontend and rejected: Workers Free gives 10 ms of CPU per request and a 3 MiB compressed
bundle, while Next SSR plus the `next/og` cards added by `add-public-seo` need more of both.
Workers Paid ($5/month) would violate the zero-cost goal. Running Next on Cloud Run keeps image
generation on a Node runtime where it already works.

**Alternative considered:** Cloudflare Worker as a pure path router in front of two Cloud Run
services. It works within the free CPU budget, but the web app's existing rewrite already
provides the same routing, so the Worker would add a moving part and a deployment artifact
without changing behavior. It is not part of this change.

### D2 — One public origin through the existing rewrite

The browser addresses only the web service's hostname. `/api/*` reaches the API through the
`next.config.ts` rewrite; server-rendered fetches use `requestOrigin()` and therefore the same
path. This preserves the host-only cookie: the browser stores it for the web hostname and sends it
on `/api/admin/*` to that hostname, and the rewrite forwards it to the API.

The API remains reachable at its own `*.run.app` hostname with unauthenticated invocations
allowed. That is acceptable: `/api/public/*` is public by definition, and `/api/admin/*` is
protected by the cookie guard. The alternative — Cloud Run internal ingress plus service-to-service
IAM — would require the web server to mint and attach an ID token on every proxied request, which
Next's rewrite cannot do.

**Boundary impact:** none. No route's prefix changes, the cookie keeps
`HttpOnly; Secure; SameSite=Lax; Path=/api/admin`, and no admin code is imported by a public
route. The API's public hostname is an implementation detail, not a browser-facing origin.

### D3 — Two Dockerfiles, one build context

Containers are built from the repository root because npm workspaces need the root lockfile and
the sibling `package.json` files. `deploy/api.Dockerfile` and `deploy/web.Dockerfile` are named
rather than placed at the root so a single repository can produce two images.

- **API image:** install all workspaces, run `npm run build -w apps/api` (which generates the
  Prisma client), then install a production-only dependency tree in the runtime stage and copy the
  generated client from the build stage. This keeps the Prisma CLI out of the image while
  guaranteeing the generated client exists. Runtime command: `node apps/api/dist/main.js`.
- **Web image:** install, run `npm run build -w apps/web` with `API_ORIGIN` supplied as a build
  argument, then copy Next's standalone output, static assets and `public/`. Runtime command:
  `node apps/web/server.js`.

`next.config.ts` enables `output: 'standalone'` only when `NEXT_OUTPUT=standalone`, together with
an explicit `outputFileTracingRoot` at the repository root. Keeping the setting conditional means
`npm start` still works locally, because `next start` refuses to run a standalone build.

**Alternative considered:** a single image running both processes. It would double the per-instance
memory and make independent scaling impossible; rejected.

### D4 — API origin is build-time, site origin is runtime

`API_ORIGIN` is compiled into the `/api/:path*` rewrite, so the web image is built after the API's
URL is known. `SITE_URL` (and the contact settings) are read per request, so they are set on the
Cloud Run service and can change with a new revision, without a rebuild. The runbook therefore
deploys the API first, then builds and deploys the web image with the API URL, then sets
`SITE_URL` to the web service's URL.

**Alternative considered:** replacing the rewrite with a runtime proxy route handler that reads
`API_ORIGIN` per request. It removes the deploy ordering, but correct forwarding of cookies,
request bodies, streaming responses and status codes is subtle, and the rewrite already exists and
is tested by every local render. Rejected for this change.

### D5 — Neon: pooled runtime connection, direct migrations, bounded pool

- `DATABASE_URL` holds the Neon **pooled** endpoint and is the only connection string the running
  API reads.
- `apps/api/prisma.config.ts` resolves its CLI URL as
  `DIRECT_DATABASE_URL ?? DATABASE_URL ?? unconfigured`. Prisma CLI commands (migrate, introspect)
  therefore use the direct endpoint when it is provided; the running application never reads
  `DIRECT_DATABASE_URL`.
- `PrismaService` passes `max: DATABASE_POOL_MAX` to `PrismaPg`, defaulting to 5. `pg`'s `PoolConfig`
  accepts `max`, so no new dependency is needed. The value is validated once at startup; an
  invalid value fails the revision with an error naming the variable.
- The Cloud Run API is capped at 3 instances, so the worst case is 15 connections, within Neon
  Free's allowance for a 0.25 CU compute.
- The Neon project is created on Postgres 16 to keep the `workspace-toolchain` requirement that
  local and production run the same major version. If Neon no longer offers 16 at deployment time,
  the follow-up is to move `docker-compose.yml` and that requirement to the offered major, not to
  silently diverge.

**Backend placement:** the only backend code touched is `PrismaService` (the connection layer
below the repository) and `prisma.config.ts` (CLI configuration). No controller, service, or
repository gains deployment logic; no query moves.

### D6 — The production seed creates only the admin by default

`SEED_PRODUCTS=false` makes the seed skip product upserts and only ensure the admin account.
Unset behaves exactly as today, so `prisma migrate dev` and local setup keep their demo catalog.
This avoids publishing example products with placeholder prices on the first deploy.

### D7 — Secrets

`JWT_SECRET` is created in Secret Manager and attached with `--set-secrets`; it is never written
to `.env` in the image, a Cloud Build substitution, or the repository. `ADMIN_USERNAME` and
`ADMIN_PASSWORD` are supplied only on the operator's seed command line and exist in the database
as an argon2 hash afterwards. Neon credentials reach Cloud Run through `--set-env-vars` (or a
secret, at the operator's discretion) and are never committed.

### D8 — Free-tier guardrails

- Cloud Run: `--min-instances 0`, `--max-instances 3`, 1 vCPU; 1 GiB for web (Satori image
  rendering needs headroom), 512 MiB for the API.
- Cloud Build builds both images in one submission; Artifact Registry keeps only the tags still
  referenced by revisions, and the runbook tells the operator to delete old revisions/images.
- A billing budget with an alert is part of the setup, because Cloud Run requires a billing
  account even while usage is inside the free tier.
- Neon Free: one project, autosuspend enabled (default), no paid compute.

### D9 — Verification is part of the runbook

`docs/deploy.md` ends with checks that exercise the public origin end to end: home page, a product
page with metadata and JSON-LD, `/sitemap.xml`, `/robots.txt`, and an admin sign-in followed by
`/admin`. These are manual because the project deliberately has no e2e tier.

## Risks / Trade-offs

- **A billing account is required and a misconfiguration can cost money** → the runbook creates a
  budget alert before the first deploy and sets bounded max instances.
- **Free-tier terms can change** → limits are documented in `docs/deploy.md` with the date they
  were checked; the deployment stays on free plans rather than assuming a permanent price.
- **Cold starts** (Cloud Run scale-to-zero plus Neon autosuspend) → accepted for a low-traffic
  catalog; the first request after idleness is slower. Raising `min-instances` would remove the
  cold start and the zero cost, so it is not done.
- **The API's login throttle sees the web service's address** because the rewrite proxies the
  request. The 5-per-minute limit is effectively account-wide for the single admin. This is not
  changed here; if abuse becomes a problem, the fix is to forward a trusted client address and
  configure Express accordingly.
- **The web image is tied to the API origin** → a new API hostname requires a web rebuild. Cloud
  Run keeps a service's URL across revisions, so this only happens when the service is recreated.
- **Migrations are forward-only** → a failed migration is recovered by restoring a Neon branch or
  applying a corrective migration; the runbook says so explicitly.
- **Egress** is capped at 1 GiB/month on Cloud Run Free. The catalog serves HTML and external
  image URLs, so the runbook includes a check on the billing/usage page.

## Migration Plan

1. Create the Neon project (Postgres 16), record the pooled and direct connection strings.
2. Enable the GCP APIs, create the Artifact Registry repository, and store `JWT_SECRET` in Secret
   Manager.
3. From the repository root, run `prisma migrate deploy` and the seed with
   `SEED_PRODUCTS=false` against the direct URL.
4. Build both images with Cloud Build and push them to Artifact Registry.
5. Deploy the API service; copy its URL.
6. Build the web image with `API_ORIGIN` set to that URL; deploy it; copy its URL; update the web
   service's `SITE_URL`.
7. Run the verification checks.

Rollback: Cloud Run keeps prior revisions, so traffic can be moved back with
`gcloud run services update-traffic --to-revisions`. Database changes are not automatically
reversed; use a Neon branch restore or a corrective migration.

## Open Questions

None. A custom domain and any paid Cloudflare capabilities are deliberately deferred.
