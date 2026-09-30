# Data fetching and state

Worked examples for the rules summarised in `CLAUDE.md` under *Code standards → Server state*.

**Scope: the admin panel only.** Public pages are server-rendered and never use anything in this
document — see *Public pages* at the bottom.

## The split

| | Public | Admin |
|---|---|---|
| rendering | server components, SSR/ISR | client components |
| fetching | on the server, before render | in the browser, via TanStack Query |
| cache | Next.js ISR | Query cache |
| Query used? | **no** | yes |

## Where the provider goes

**In the admin layout, never the root layout.** At the root, every public visitor downloads the
provider and its cache machinery into the client bundle — for a catalog that never calls it.

```tsx
// app/admin/providers.tsx
'use client';

export function AdminProviders({ children }: { children: React.ReactNode }) {
  // Lazy initialiser: without the function form a new client is created on every render,
  // which silently discards the cache.
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
```

```tsx
// app/admin/layout.tsx — stays a server component
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminProviders>{children}</AdminProviders>;
}
```

## Query keys come from a factory

Never scatter string literals through components — invalidation only works if the keys match
exactly.

```ts
// lib/queries/product-keys.ts
export const productKeys = {
  all: ['products'] as const,
  list: (filters: ProductFilters) => [...productKeys.all, 'list', filters] as const,
  detail: (id: string) => [...productKeys.all, 'detail', id] as const,
};
```

## Every mutation invalidates

This is the whole reason Query is here. Without it, you delete a product and the row is still on
the list.

```tsx
// lib/queries/use-publish-product.ts
export function usePublishProduct() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, published }: PublishInput) =>
      api.put(`/api/admin/products/${id}`, { published }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.all }),
  });
}
```

Invalidate at the `all` level rather than a single list key, so the list *and* any open detail
view both refresh. The extra refetch is cheap; a stale detail page is not.

## Never fetch with `useEffect`

Query owns loading, error and retry. A hand-rolled `useEffect` throws all three away and
reintroduces the race conditions Query exists to prevent.

```tsx
// BAD
function ProductList() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/products')
      .then((r) => r.json())
      .then(setProducts)
      .finally(() => setLoading(false));
  }, []);
  // ...plus a manual refetch after every mutation, and no error state at all
}
```

```tsx
// GOOD
function ProductList() {
  const { data: products, isPending, error } = useQuery({
    queryKey: productKeys.list(filters),
    queryFn: () => api.get<Product[]>('/api/admin/products', filters),
  });

  if (isPending) return <Skeleton />;
  if (error) return <ErrorState error={error} />;

  return <ProductTable products={products} />;
}
```

## Never copy query data into component state

Two sources of truth, and the copy is the one that goes stale.

```tsx
// BAD — the table now shows whatever was fetched on first render, forever
const { data } = useQuery({ queryKey: productKeys.all, queryFn: fetchProducts });
const [products, setProducts] = useState(data);
```

Derive what you need during render instead. If a value is expensive, that is what `useMemo` is
for — not a second copy.

## One API helper

All requests go through `lib/api.ts`, which sets `credentials: 'include'` (the auth cookie is
`HttpOnly` and must ride along), unwraps errors, and is typed. Components never call `fetch`
directly — otherwise the cookie is forgotten exactly once, on the one call nobody tested.

```ts
// lib/api.ts
export const api = {
  get: <T>(url: string, params?: Record<string, string>) =>
    request<T>(url, { method: 'GET', params }),
  put: <T>(url: string, body: unknown) => request<T>(url, { method: 'PUT', body }),
  // ...
};
```

## Public pages

The catalog is server-rendered. Server components fetch directly — no Query, no `useEffect`, no
client-side loading state. A published product page should arrive as complete HTML.

**A public route must never import from the admin query layer.** If you find yourself wanting a
query hook in `app/(public)/`, the data belongs in a server component instead.

---

## Why there is no global store

There is no Zustand, Redux, or equivalent, and this is deliberate rather than an oversight.

Every piece of state this app has already has a home:

| State | Where it lives |
|---|---|
| products, categories | server state — the Query cache |
| product form inputs | local `useState` in the form |
| admin list search and filters | the URL, via `useSearchParams` |
| sidebar collapsed | local state in the admin layout |
| is the admin logged in | server — `GET /api/admin/auth/me` (the cookie is `HttpOnly`, so JS cannot read it) |
| light/dark theme | a class on `<html>` |

Nothing is left over. A store added today would be created empty, and the first thing that ever
lands in an empty store is a copy of the products list — which then drifts from the query cache,
leaving two answers to "what products exist" and no way to tell which is right. That duplication
is not a risk of adding a global store here; it is the main thing that would happen.

**Revisit only when a genuine cross-route client workflow appears** — state that two or more
unrelated admin screens must share and that neither the URL nor the server can hold. "The admin
is getting bigger" is not that trigger, and a bigger list of screens is still just queries and
local state.
