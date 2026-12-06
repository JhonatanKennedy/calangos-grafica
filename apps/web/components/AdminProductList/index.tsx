'use client';

import { useCallback, useEffect, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AdminProductFilters } from '@/components/AdminProductFilters';
import {
  filterProducts,
  filteredSummary,
  filtersQueryString,
  hasActiveFilters,
  NO_FILTERS,
  NO_MATCHES_MESSAGE,
  parseProductFilters,
  type ProductFilters,
  type PublicationFilter,
  type StockFilter,
} from '@/lib/admin-product-filters';
import { catalogueSummary, EMPTY_CATALOGUE_MESSAGE } from '@/lib/admin-product-list';
import { useProducts } from '@/lib/queries/products';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ProductRow } from './ProductRow';

/** How long typing pauses before the name is written to the URL. */
const NAME_FILTER_DEBOUNCE_MS = 300;

/**
 * The console's product list: every product, published or not, with its publication state visible,
 * narrowed by the filters in the URL.
 *
 * ## Where the state lives
 *
 * Publication and stock come straight from `useSearchParams`. The name has a local state as well,
 * because a controlled input whose value round-trips through the router can drop keystrokes. The
 * local value filters the list immediately; after a pause it is written to the URL, and discrete
 * filter changes write it immediately. The URL stays the durable record, so reload and
 * back/forward restore it — `popstate` is what carries the name back from the browser's history.
 *
 * Filtering is a pure call over the data TanStack Query already holds. Nothing is copied into
 * state and no filter change causes a request.
 *
 * ## Why the states are separate returns
 *
 * Pending, failed, empty and listed are four different screens. An empty catalogue keeps its own
 * sentence, because "no products exist" and "your filters matched nothing" call for different
 * next actions. Written as guard clauses, each state is a line a reader can find; the listed
 * screen is where the filter bar and the table live together.
 */
export function AdminProductList() {
  const { data: products, isPending, error } = useProducts();
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const { name: urlName, publication, stock } = parseProductFilters(searchParams);
  const [name, setName] = useState(urlName);

  const pushFilters = useCallback(
    (next: ProductFilters) => {
      const query = filtersQueryString(next);
      router.push(query === '' ? pathname : `${pathname}?${query}`, { scroll: false });
    },
    [router, pathname],
  );

  // Back and forward move the URL without going through the controls. Adopting the name here
  // keeps the input in step; publication and stock arrive through `useSearchParams`.
  useEffect(() => {
    function handlePopState() {
      const params = new URLSearchParams(window.location.search);
      setName(parseProductFilters(params).name);
    }

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // A pause in typing is what turns the local name into URL state. `trim()` mirrors the URL's
  // trimmed value, so a trailing space does not schedule a second write of the same query.
  useEffect(() => {
    if (name.trim() === urlName) return;

    const timer = setTimeout(() => {
      pushFilters({ name, publication, stock });
    }, NAME_FILTER_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [name, urlName, publication, stock, pushFilters]);

  if (isPending) {
    return <p className="text-muted-foreground">Carregando produtos…</p>;
  }

  if (error !== null) {
    return (
      <p role="alert" className="text-destructive">
        Não foi possível carregar os produtos.
      </p>
    );
  }

  if (products.length === 0) {
    return <p className="text-muted-foreground">{EMPTY_CATALOGUE_MESSAGE}</p>;
  }

  const filters: ProductFilters = { name, publication, stock };
  const visible = filterProducts(products, filters);
  const summary = hasActiveFilters(filters)
    ? filteredSummary(visible.length, products.length)
    : catalogueSummary(products.length);

  function handlePublicationChange(next: PublicationFilter) {
    pushFilters({ name, publication: next, stock });
  }

  function handleStockChange(next: StockFilter) {
    pushFilters({ name, publication, stock: next });
  }

  function handleClear() {
    setName('');
    pushFilters(NO_FILTERS);
  }

  return (
    <div className="space-y-4">
      <AdminProductFilters
        filters={filters}
        onNameChange={setName}
        onPublicationChange={handlePublicationChange}
        onStockChange={handleStockChange}
        onClear={handleClear}
      />

      <div className="space-y-2">
        <p className="text-muted-foreground text-sm">{summary}</p>

        {visible.length === 0 && <p className="text-muted-foreground">{NO_MATCHES_MESSAGE}</p>}

        {visible.length > 0 && (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Preço</TableHead>
                  <TableHead>Estoque</TableHead>
                  <TableHead>Situação</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((product) => (
                  <ProductRow key={product.id} product={product} />
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    </div>
  );
}
