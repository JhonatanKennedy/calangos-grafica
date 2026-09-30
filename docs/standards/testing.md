# Testing standards

Worked examples for the rules summarised in `CLAUDE.md` under *Testing*. Runner is **Vitest** in
both workspaces.

End-to-end tests are deliberately **not** written. That decision is out of scope and should not
be revisited without being asked.

## The pyramid

Write many fast unit tests, fewer integration tests, and no e2e tests.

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

A unit test that touches Postgres, the network, or the filesystem is not a unit test. If the thing
under test cannot run without a database, it belongs in the integration tier.

## FIRST

Every test must be **F**ast, **I**ndependent, **R**epeatable, and **S**elf-validating. The "T"
(timely) is not enforced here.

- **Fast** — milliseconds. Slow tests stop being run, and a test that is not run is not a test.
- **Independent** — any test can run alone, in any order, and pass. No shared mutable state
  between tests, no dependence on the previous test having run.
- **Repeatable** — same result every time, on any machine, with no network. No `Date.now()` or
  `Math.random()` taken directly; inject them so the test can control them.
- **Self-validating** — the test asserts. It does not log output for a human to inspect later.

```ts
// BAD — three behaviours, shared mutable state, order-dependent.
// Breaks Fast, Independent and one-behaviour-per-test at the same time.
let calls = 0;

it('works', () => {
  calls++;
  expect(stockLevel(0)).toBe('out');
  expect(stockLevel(5)).toBe('low');
  expect(stockLevel(6)).toBe('in');
  expect(calls).toBeGreaterThan(0);
});
```

```ts
// GOOD — one behaviour per test, no shared state, asserts only what matters
describe('stockLevel', () => {
  it('reports out of stock at zero', () => {
    expect(stockLevel(0)).toBe('out');
  });

  it('reports low stock at the threshold boundary', () => {
    expect(stockLevel(5)).toBe('low');
  });

  it('reports in stock above the threshold', () => {
    expect(stockLevel(6)).toBe('in');
  });
});
```

## Conventions

- Name tests by **behaviour**, not by method: `it('reports low stock at the threshold boundary')`,
  not `it('works')`.
- Follow **Arrange–Act–Assert**, separated by blank lines when the test is longer than a few lines.
- **Test behaviour, not implementation.** Assert what the unit returns or throws, not which private
  methods it called. A test that breaks when you rename an internal helper is a test that punishes
  refactoring.
- **Boundaries get their own tests.** `0`, the threshold, exactly one above it, and negatives.
- **Integration tests use a real migrated database** via `TEST_DATABASE_URL`. The point of the tier
  is to exercise actual SQL, so mocking Prisma there defeats it. Each suite cleans up after itself.
- **Never commit `.only`.** A focused test that reaches main silently deletes the rest of the suite.
- Do not chase a coverage number. Cover the rules and the edges; ignore the rest.
