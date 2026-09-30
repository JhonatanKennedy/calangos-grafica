# TypeScript & JavaScript standards

Worked examples for the rules summarised in `CLAUDE.md` under *Code standards → TypeScript and
JavaScript*. Read this before writing non-trivial logic.

## Never `any`

Use `unknown` at boundaries and narrow it.

```ts
// BAD
function hydrate(raw: any) {
  return raw.price * 1.1;
}

// GOOD
function hydrate(raw: unknown): Product {
  if (!isProduct(raw)) throw new Error('invalid product payload');
  return raw;
}
```

## Guard clauses, not nesting

One level of indentation inside a function body. Return early. This is the single biggest
readability win available, and it applies to React components too.

```ts
// BAD
function statusLabel(p: Product): string | null {
  if (p) {
    if (p.published) {
      if (p.quantity > 0) {
        return 'Disponível';
      } else {
        return 'Esgotado';
      }
    } else {
      return null;
    }
  }
  return null;
}

// GOOD
function statusLabel(p: Product | null): string | null {
  if (!p?.published) return null;
  return p.quantity > 0 ? 'Disponível' : 'Esgotado';
}
```

## Never nest ternaries

One conditional expression per line. Two or more means extract a function or use a lookup table —
non-negotiable in JSX, where a nested ternary is genuinely hard to read and easy to get backwards.

```tsx
// BAD
<span>
  {p.quantity > 0 ? (p.published ? 'Disponível' : 'Rascunho') : 'Esgotado'}
</span>

// GOOD
const LABEL: Record<ProductStatus, string> = {
  available: 'Disponível',
  draft: 'Rascunho',
  outOfStock: 'Esgotado',
};

<span>{LABEL[productStatus(p)]}</span>
```

## `??`, never `||`, for defaults

`||` swallows `0`, `''`, and `false` — all of which are legitimate here. A price of `0` and a
quantity of `0` are real values.

```ts
// BAD — a free product silently becomes R$ 10
const price = product.price || 10;

// GOOD
const price = product.price ?? 10;
```

## `===` always

The one accepted exception is `x == null`, which intentionally matches both `null` and
`undefined`.

## Never mutate an argument or an imported value

Use `const` by default; build new arrays and objects instead of pushing into a caller's.

```ts
// BAD
function withDefaults(products: Product[]) {
  products.push(FALLBACK_PRODUCT); // the caller's array just changed
}

// GOOD
function withDefaults(products: Product[]): Product[] {
  return [...products, FALLBACK_PRODUCT];
}
```

## Transform with `map` / `filter` / `reduce`

`forEach` is for side effects only. Using it to build a collection is a loop wearing a costume.

```ts
// BAD
const names: string[] = [];
products.forEach((p) => names.push(p.name));

// GOOD
const names = products.map((p) => p.name);
```

## `async` / `await`, never mixed with `.then()`

Do not mix the two styles in one function.

## No magic values

A literal that carries meaning gets a name.

```ts
// BAD
if (product.quantity <= 5) return 'low';

// GOOD
const LOW_STOCK_THRESHOLD = 5;
if (product.quantity <= LOW_STOCK_THRESHOLD) return 'low';
```

## Errors

In the API, throw Nest's HTTP exceptions (`NotFoundException`, `BadRequestException`) so the
status code is correct. Never `catch` an error just to log it and continue, and never return an
error object with a 200.

## Exports

Named exports, except where a framework requires a default export — Next.js route files and
`next.config.ts`.
