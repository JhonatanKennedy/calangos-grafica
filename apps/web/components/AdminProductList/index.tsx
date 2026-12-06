'use client';

import { catalogueSummary, EMPTY_CATALOGUE_MESSAGE } from '@/lib/admin-product-list';
import { useProducts } from '@/lib/queries/products';
import { Table, TableBody, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ProductRow } from './ProductRow';

/**
 * The console's product list: every product, published or not, with its publication state visible.
 *
 * The only client-side job here is reading the query and picking which of four things to render.
 * Nothing decides anything: the labels and the summary come from `lib/admin-product-list.ts`, the
 * price formatting from `lib/format-price.ts`, and the row is its own component.
 *
 * ## Why the four states are separate returns
 *
 * Pending, failed, empty and listed are four different screens, and the one that is easiest to get
 * wrong is the third: an empty catalogue that renders an empty `<Table>` looks exactly like a
 * broken page, which is why the spec asks for a sentence instead. Written as guard clauses, each
 * state is a line a reader can find; nested inside the table markup they would be conditions
 * spread across a cell and a body.
 *
 * The error state here is deliberately plain. A `401` is not a failure — it means nobody is signed
 * in — and task 4.9 is where that is turned into the sign-in page.
 */
export function AdminProductList() {
  const { data: products, isPending, error } = useProducts();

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

  return (
    <div className="space-y-2">
      <p className="text-muted-foreground text-sm">{catalogueSummary(products.length)}</p>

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
            {products.map((product) => (
              <ProductRow key={product.id} product={product} />
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
