# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

`calangos-grafica` is a small ERP for a print shop (gráfica), and its job is deliberately narrow:

1. **Admin** registers products and chooses which ones are published.
2. **Public** visitors browse the published products.

There is no pricing engine, no quote flow, no orders, no invoicing, and no inventory movement.
`price` is stored data, never computed. `quantity` is a stock count, not a package size.

Scope creep is the main risk on this project. If a change starts to look like a general
e-commerce platform, stop and ask.

## Repository layout

```
apps/
  api/        Nest + Prisma — the REST API
  web/        Next.js — public SSR catalog + /admin route group
packages/
  shared/     types shared by both sides (Product, DTOs, enums)
docs/
  standards/  coding standards with worked examples (read on demand)
openspec/     OpenSpec planning artifacts
```

It is an npm workspaces monorepo. `packages/shared` exists so the `Product` type cannot drift
between the API and the web app — if you find yourself redefining a domain type in `apps/web`,
import it from `@calangos/shared` instead.

## Commands

These are the intended script names. The first scaffolding change must create them in the root
`package.json`; until it does, they will not resolve.

```bash
npm install                    # root; installs every workspace
npm run dev                    # api + web together
npm run dev -w apps/api
npm run dev -w apps/web
npm run build
npm run lint
npm run test                   # unit tests, every workspace
npm run test:integration       # integration tests (needs a test Postgres)
npx prisma migrate dev -w apps/api
npx shadcn@latest add button   # run from apps/web; vendors a component into the repo
```

## Backend architecture

Strict layering. Each layer has exactly one job:

```
HTTP --> Controller --> Service --> Repository --> Prisma/Postgres
```

- **Controller** — HTTP shape only: route, DTO validation via `class-validator`, status codes.
  A controller must never import Prisma.
- **Service** — orchestration and the only place state transitions live (currently: publish,
  stock changes). This layer is intentionally thin today; keep it anyway, because it is where
  the next real rule will land.
- **Repository** — every Prisma query lives here, and nothing else does. No business logic.

DTOs are the API contract. Validate input with `class-validator`; never hand-roll `if (!body.x)`
checks in a handler.

## The public / admin boundary

This is the most important rule in the repo.

```
/api/public/*    unauthenticated — every field it returns is public-safe by definition
/api/admin/*     cookie-authenticated
```

- Nothing under `/api/admin/*` may ever be reachable without passing the auth guard. The guard
  is applied at the route-prefix level, not per-route, so a new admin route cannot forget it.
- Today every product field is public-safe (name, description, price, photo, quantity, category).
  **If a non-public field is ever added** — cost, supplier, margin, internal notes — the public
  response must become an explicit field whitelist. Do not solve it by adding a `select` to a
  query and trusting future edits to preserve it.
- `/api/admin/*` must never be fetched from a public route in the web app.

### Auth mechanism

Single admin user. Password hashed with **argon2** (not bcrypt). JWT delivered in a cookie:

```
Set-Cookie: token=<jwt>; HttpOnly; Secure; SameSite=Lax; Path=/api/admin
```

`HttpOnly` so JavaScript cannot read it; `SameSite=Lax` so cross-site POSTs do not carry it;
`Path=/api/admin` so it is never even sent to public endpoints. Logout is clearing the cookie.
`tokenVersion` on the user row is bumped on password change and checked by the guard, so a
password change invalidates existing tokens. Login is rate-limited.

Never store the token in `localStorage` or return it in a response body.

## Frontend architecture

One Next.js app, two route groups:

- `/`, `/produtos/:id`, `/categoria/:slug` — **public**, server-rendered (SSR/ISR) so crawlers
  get real HTML. Published products should be pre-rendered and revalidated on publish.
- `/admin/*` — **private**, client-side rendered, guarded. Public visitors must never download
  admin JS; rely on route-level code splitting and do not import admin code from public routes.
  The `QueryClientProvider` mounts here (`app/admin/layout.tsx`), never in the root layout.

Styling is Tailwind with a vendored shadcn/ui component layer:

```
apps/web/
  app/                    routes — Next.js owns this tree (page.tsx, layout.tsx)
  components/
    ui/                   shadcn/ui components — files in the repo, edit them freely
    ProductCard/          one folder per app component
      index.tsx
      ProductImage.tsx
      StockBadge.tsx
      styles.module.css
  lib/                    pure functions and helpers
```

Language: UI strings and category names are **pt-BR**; code identifiers, comments, and commit
messages are English.

### Component structure

Every component lives in a folder named after it, and that folder's `index.tsx` **is** the
component — not a re-export pointing somewhere else.

```
components/
  ProductCard/
    index.tsx            <- the main component; this is what everyone imports
    ProductImage.tsx     <- subcomponent, used only by ProductCard
    StockBadge.tsx       <- subcomponent, used only by ProductCard
    styles.module.css    <- optional; only when Tailwind cannot express it
```

The payoff is that an import reads as the component's name:

```tsx
import { ProductCard } from '@/components/ProductCard';
```

- **`index.tsx` holds the component itself.** Not a barrel that re-exports from a sibling file.
  A barrel adds an indirection with no benefit and turns "where is this defined?" into a search.
- **Subcomponents are plain files inside the parent folder** for as long as only that parent
  uses them.
- **A subcomponent needed by a second component gets promoted** to its own top-level folder at
  `components/<Name>/index.tsx`. This is what keeps the nesting honest: if you ever write
  `import { StockBadge } from '@/components/ProductCard/StockBadge'` from outside the
  `ProductCard` folder, that import is the signal it should have been promoted.
- **CSS is the exception, not the default.** Tailwind utilities cover almost everything. Add a
  stylesheet inside the component folder only for what utilities genuinely cannot express —
  keyframes, complex descendant selectors, print styles. Use `styles.module.css` rather than a
  plain `.css`, so the rules stay scoped to that component instead of leaking globally.

**This convention covers `components/`. It does not cover `app/`.** The App Router tree is
Next.js's, and its filenames (`page.tsx`, `layout.tsx`, `route.ts`) are framework contracts —
`index.tsx` is not one of them, and renaming a route file will silently break routing.

**Exception: `components/ui/` stays flat.** shadcn/ui's CLI writes `ui/button.tsx`, and
re-running `npx shadcn add` regenerates files at that exact path. Reorganizing them into folders
means every future `add` drops a flat duplicate next to your moved copy. Leave the generated
files where the CLI puts them; edit their contents freely, just not their location.

---

## Code standards

The rules below are binding and apply everywhere. Each has a worked bad/good example:

| Area | Worked examples |
|---|---|
| TypeScript & JavaScript | `docs/standards/typescript.md` |
| Nest | `docs/standards/backend.md` |
| Next.js, React & styling | `docs/standards/frontend.md` |
| Server state (admin only) | `docs/standards/data-fetching.md` |
| Testing | `docs/standards/testing.md` |

**Read the relevant file before writing non-trivial code in that area.** The summaries here are
the contract; those files show what violating it looks like.

### TypeScript and JavaScript

- Never `any` — use `unknown` at boundaries and narrow it.
- Guard clauses, not nesting: one level of indentation inside a function body, return early.
- Never nest ternaries. Two or more conditionals means a lookup table or an extracted function.
- `??` for defaults, never `||` — `||` swallows `0`, `''` and `false`, all of which are real
  values here.
- `===` always; `x == null` is the only accepted exception.
- Never mutate an argument or an imported value.
- `map` / `filter` / `reduce` to transform; `forEach` is for side effects only.
- `async` / `await`, never mixed with `.then()` chains in one function.
- No magic values — name the literal.
- Throw Nest HTTP exceptions in the API; never return an error object with a 200.
- Named exports, except where a framework requires a default (`page.tsx`, `next.config.ts`).

### Nest

- One module per domain under `apps/api/src/modules/<domain>/`.
- Controllers are HTTP in / HTTP out — no Prisma, no rules, no query building.
- Services hold orchestration and every state transition.
- Repositories hold every Prisma query, and nothing else.
- Every input is a DTO with `class-validator`.
- Configuration through `ConfigService`; never read `process.env` in a service.
- Inject through the constructor; never `new SomeService()`.

### Next and React

- Server Components by default; `'use client'` only for state, effects, handlers or browser
  APIs, and at the leaves.
- Fetch public data on the server. Never `useEffect` + `fetch` for the catalog.
- Components are presentational. Business rules go in pure functions under `apps/web/lib/`.
- One job per component; if you describe it with an "and", split it.
- Composition over configuration — children and slots, not boolean flags.
- Props typed inline; no `React.FC`.
- Folder-per-component layout: see *Component structure* above.

### Styling

- Theme tokens, never hardcoded values. Every page works in light and dark.
- `cn()` for conditional classes, not template strings.
- Never hand-roll dialogs, dropdowns, comboboxes or tooltips — use the shadcn/ui component.
- A stylesheet inside a component folder only for what Tailwind cannot express, as
  `styles.module.css`.

### Server state (admin only)

- TanStack Query owns server data in the admin. Public pages are server-rendered and never use it.
- The `QueryClientProvider` mounts in `apps/web/app/admin/layout.tsx` — **never the root
  layout**, or every public visitor bundles it.
- Every mutation invalidates the affected query keys. Never refetch by hand.
- Query keys come from the factory in `lib/queries/`, never from string literals in components.
- Never fetch with `useEffect`; never copy query data into `useState`.
- All requests go through `lib/api.ts`, which sets `credentials: 'include'`. Components never
  call `fetch` directly.
- A public route must never import from the admin query layer.

## Testing

Runner is **Vitest** in both workspaces. End-to-end tests are deliberately not written — do not
revisit that without being asked. Worked examples: `docs/standards/testing.md`.

### The pyramid

Many fast unit tests, fewer integration tests, no e2e.

```
                /\
               /  \          e2e          <- NOT written (deliberate)
              /    \
             /------\
            /        \       integration  <- fewer; real Postgres
           /          \
          /------------\
         /              \    unit         <- the bulk; no I/O at all
        /________________\
```

| | unit | integration |
|---|---|---|
| scope | one function or class | module + a real database |
| database | none | real Postgres, migrated |
| mocks | only at boundaries (HTTP, clock, random) | none — do not mock Prisma |
| speed | milliseconds | seconds |
| location | `*.spec.ts` beside the source | `apps/api/test/integration/*.spec.ts` |

A unit test that touches Postgres, the network, or the filesystem is not a unit test. If the
thing under test cannot run without a database, it belongs in the integration tier.

### FIRST

Every test must be **F**ast, **I**ndependent, **R**epeatable and **S**elf-validating. The "T"
(timely) is not enforced here.

- **Fast** — milliseconds. Slow tests stop being run, and a test that is not run is not a test.
- **Independent** — any test passes alone, in any order. No shared mutable state between tests.
- **Repeatable** — same result on any machine, no network. Inject `Date.now()` and `Math.random()`
  rather than calling them directly.
- **Self-validating** — the test asserts; it does not log output for a human to inspect later.

### Conventions

- Name tests by behaviour: `it('reports low stock at the threshold boundary')`, not `it('works')`.
- Arrange–Act–Assert.
- Test behaviour, not implementation — assert what a unit returns or throws, not which private
  methods it called.
- Boundaries get their own tests: `0`, the threshold, one above it, negatives.
- Integration tests use a real migrated database via `TEST_DATABASE_URL`; mocking Prisma there
  defeats the tier.
- Never commit `.only`.
- Do not chase a coverage number. Cover the rules and the edges.

## Dependency discipline

Keep the library count minimal. Approved today:

| Workspace | Allowed |
|---|---|
| `apps/api` | `@nestjs/{common,core,platform-express,config,jwt}`, `prisma`, `@prisma/client`, `class-validator`, `class-transformer`, `argon2`, `@nestjs/throttler` |
| `apps/web` | `next`, `react`, `react-dom`, `@tanstack/react-query`, `tailwindcss`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, plus the Radix primitive a given shadcn/ui component needs |
| dev, both | `vitest`, `@vitest/coverage-v8`, `eslint`, `prettier`, `typescript` |
| `packages/shared` | none |

Deliberately absent: installed component libraries (Mantine, Chakra, MUI, AntD, DaisyUI),
TypeORM, Swagger, axios, react-hook-form, Jest, Playwright, Cypress.

**No global client store — no Zustand, Redux, or equivalent.** This app has no global client
state: server data belongs to the Query cache, form and UI state is local, and admin filters
belong in the URL. An empty store would fill up with a copy of the products list and drift from
the cache. `docs/standards/data-fetching.md` has the full reasoning and names the trigger that
would justify revisiting this.

shadcn/ui is the sanctioned exception to "no component library" precisely because it is not a
dependency — the components are files in this repo. Prefer vendoring a shadcn/ui component over
installing a package that does the same job.

Do not add anything else without saying so explicitly and getting agreement first. "It made this
one thing easier" is not sufficient reason.

## Deploy constraints

Target is Google Cloud. Two Cloud Run services — Next (`apps/web`) and Nest (`apps/api`) —
behind one public hostname, so `/api/*` and the app share an origin. That keeps the auth cookie
first-party and removes the need for CORS entirely. The exact routing (GCLB path routing vs
Next.js `rewrites`) is not finalized.

Cloud Run scales to zero and opens many connections, while Cloud SQL caps them. Use a singleton
Prisma client via the Cloud SQL connector with an explicit `connection_limit`. This is the most
common way this exact stack falls over in production.

## Working here

- Plan non-trivial work through OpenSpec (`/opsx:propose`, then `/opsx:apply`). Project context
  and per-artifact rules live in `openspec/config.yaml`.
- New backend code belongs in a module under `apps/api/src/modules/`, split across the three
  layers, not in a service file that reaches for Prisma directly.
- New logic that a component needs goes in `apps/web/lib/` as a pure function with its own unit
  test, and the component receives the result as a prop.
