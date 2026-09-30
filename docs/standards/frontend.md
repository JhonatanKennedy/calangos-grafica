# Frontend standards — Next.js & React

Worked examples for the rules summarised in `CLAUDE.md` under *Code standards → Next and React*
and *Code standards → Styling*.

The component folder layout (`ProductCard/index.tsx`, subcomponents, optional `styles.module.css`)
is defined in `CLAUDE.md` under *Component structure*, because it is file architecture rather
than a coding style.

## Server Components by default

Add `'use client'` only when the file needs state, effects, event handlers, or a browser API —
and push it down to the leaves. Putting it on a page that wraps everything turns the whole tree
into a client bundle.

## Fetch public data on the server

The catalog must never be a `useEffect` + `fetch` loop. Server-rendered HTML is the entire
reason this app uses Next.js; a client-side fetch throws that away and gives crawlers an empty
`<div>`.

## Components are presentational

Business rules do not live inside components. This is the rule that matters most for
reusability: a reusable component receives data and renders it. The moment it decides *whether*
something is available, it can only ever be used in that one context.

```tsx
// BAD — the component owns the rule, so it is now impossible to reuse
export function ProductCard({ product }: { product: Product }) {
  const label =
    product.quantity > 5
      ? 'Em estoque'
      : product.quantity > 0
        ? 'Últimas unidades'
        : 'Esgotado';

  return <div>{product.published ? label : 'Indisponível'}</div>;
}
```

The rule moves to a pure function. Pure means it is trivially unit-testable and can be used by the
API, the catalog, and the admin panel without duplication.

```ts
// lib/product-status.ts — no React, no fetching, just logic
export type StockLevel = 'out' | 'low' | 'in';

const LOW_STOCK_THRESHOLD = 5;

export function stockLevel(quantity: number): StockLevel {
  if (quantity <= 0) return 'out';
  return quantity <= LOW_STOCK_THRESHOLD ? 'low' : 'in';
}
```

```tsx
// components/ProductCard/index.tsx — presentation only, reusable anywhere
export function ProductCard({ product }: { product: Product }) {
  return (
    <Card>
      <ProductImage src={product.photoUrl} alt={product.name} />
      <CardTitle>{product.name}</CardTitle>
      <Price value={product.price} />
      <StockBadge level={stockLevel(product.quantity)} />
    </Card>
  );
}
```

## One job per component

If you describe it with an "and", split it.

## Composition over configuration

Pass children and slots rather than accumulating boolean flags, which multiply into untestable
combinations.

```tsx
// BAD — every new display option doubles the branches
<Card title="Banner" showImage showPrice showBadge badgeText="Últimas" />

// GOOD — the caller decides what is inside
<Card>
  <CardImage src={product.photoUrl} />
  <CardTitle>{product.name}</CardTitle>
  <StockBadge level="low" />
</Card>
```

## Props

Type props inline. Do not use `React.FC` — it obscures the props type and adds an implicit
`children`.

## Styling

Use theme tokens, never hardcoded values, so the palette and spacing stay changeable in one place
and light/dark keep working.

```tsx
// BAD — hardcoded hex, ad-hoc spacing, breaks dark mode
<div className="bg-[#1a1a1a] text-[#f5f5f5] p-[13px]">

// GOOD — tokens from the theme
<div className="bg-background text-foreground p-4">
```

Use the `cn()` helper for conditional classes instead of building template strings.

**Do not reimplement interaction primitives by hand.** Dialogs, dropdowns, comboboxes, and
tooltips come from shadcn/ui, which wraps Radix and therefore handles focus management, keyboard
navigation, and screen readers. A hand-rolled modal is an accessibility bug waiting to be filed.

Every page must be checked in light and dark mode before it is considered done.
