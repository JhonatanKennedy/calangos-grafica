# Tasks

## 1. Database configuration

- [ ] 1.1 Make `apps/api/prisma.config.ts` resolve the CLI datasource as `DIRECT_DATABASE_URL ?? DATABASE_URL ?? unconfigured`, with a comment explaining that the running API never reads the direct variable; verify by running `DATABASE_URL=postgresql://unconfigured@unconfigured.invalid:5432/unconfigured DIRECT_DATABASE_URL=<local DATABASE_URL> npm exec -w apps/api -- prisma migrate status`, which must succeed against the local database
- [ ] 1.2 Add a pure `readDatabasePoolMax` reader under `apps/api/src/prisma/` (default 5, refuse zero, negatives, fractions and non-numbers with an error naming `DATABASE_POOL_MAX`) and pass `max` to `PrismaPg` in `apps/api/src/prisma/prisma.service.ts`; add unit tests for unset, a valid value and each invalid shape, and verify with `npm run test -w apps/api`
- [ ] 1.3 Make `apps/api/prisma/seed.mjs` read `SEED_PRODUCTS`, skipping product upserts only when it is exactly `false`; verify against the local database that `SEED_PRODUCTS=false node apps/api/prisma/seed.mjs` leaves the product count unchanged while ensuring the admin account, and that running without the variable still upserts the examples
- [ ] 1.4 Document `DIRECT_DATABASE_URL`, `DATABASE_POOL_MAX` and `SEED_PRODUCTS` in `.env.example` with their defaults and that the first two are optional; verify each documented name matches the name the code reads

## 2. Container images

- [ ] 2.1 Add conditional `output: 'standalone'` and `outputFileTracingRoot` to `apps/web/next.config.ts`, enabled only when `NEXT_OUTPUT=standalone`; verify `npm run build -w apps/web` still succeeds without the variable, `NEXT_OUTPUT=standalone npm run build -w apps/web` produces `apps/web/.next/standalone/apps/web/server.js`, and `npm start -w apps/web` still starts the existing build
- [ ] 2.2 Add `deploy/api.Dockerfile` (build with `prisma generate` + `nest build`, runtime with production dependencies and the generated Prisma client, `node apps/api/dist/main.js`) and `deploy/web.Dockerfile` (build with `API_ORIGIN` as a build argument and standalone output, runtime `node apps/web/server.js`), plus a root `.dockerignore`; verify both images build with `docker build -f deploy/api.Dockerfile .` and `docker build -f deploy/web.Dockerfile --build-arg API_ORIGIN=http://localhost:3000 .`
- [ ] 2.3 Verify the API image runs and answers `GET /api/public/health` against the local Postgres, and that the web image starts with `PORT=8080` and serves the catalog when the API is reachable; record the exact commands used in `docs/deploy.md`

## 3. Build pipeline and runbook

- [ ] 3.1 Add `deploy/cloudbuild.yaml` building both images with `_API_ORIGIN` and image tags under `${_REGION}-docker.pkg.dev/$PROJECT_ID/${_REPOSITORY}`; verify its two `docker build` commands match the commands verified in task 2.2 and that every image tag appears in `docs/deploy.md`
- [ ] 3.2 Write `docs/deploy.md` as the step-by-step runbook: Neon project on Postgres 16 (pooled and direct URLs), GCP APIs, Artifact Registry, `JWT_SECRET` in Secret Manager, budget alert, migrations and admin-only seed, image build, API deploy, `API_ORIGIN` web build, web deploy, `SITE_URL` update, end-to-end verification, free-tier limits and guardrails, rollback; verify every locally executable command works as written and that the verification section matches the `production-deployment` scenarios
- [ ] 3.3 Update `CLAUDE.md`: replace the Cloud SQL deploy constraints with the Neon/Cloud Run topology, mention `deploy/` and `docs/deploy.md` in the repository layout and commands; verify `rg "Cloud SQL|Cloud SQL connector" CLAUDE.md` returns nothing and that the documented commands still resolve from the repository root
- [ ] 3.4 Run the full local gate: `npm run test`, `npm run lint`, `npm run build`, both Docker builds, and `openspec validate add-free-tier-deployment --strict`; report any failure rather than marking the task done
