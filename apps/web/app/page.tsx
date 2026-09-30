import Link from 'next/link';
import { ProductCard } from '@/components/ProductCard';
import { fetchCatalog } from '@/lib/catalog';
import { formatPrice } from '@/lib/format-price';
import { stockLevel } from '@/lib/product-status';
import { requestOrigin } from '@/lib/request-origin';

/**
 * The catalog, rendered on the server.
 *
 * The fetch goes through this server's own origin, so it travels the same `/api/:path*` rewrite
 * the browser uses and the API's location stays defined in one file. Reading the request headers
 * to build that origin is also what keeps the fetch from running during `next build`, where no
 * API is listening — `npm run build` needs no infrastructure, which is the property design D9
 * chose.
 *
 * A Server Component with no `'use client'`: the products below are in the HTML a crawler
 * receives, not filled in afterwards by a browser.
 *
 * The formatting and the stock level are computed here rather than in the card, so the card
 * renders exactly what it is given and can be reused where a different rule applies.
 */
export default async function CatalogPage() {
  const origin = await requestOrigin();
  const products = await fetchCatalog(origin);

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-8">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Calangos Gráfica</h1>
        <p className="text-muted-foreground">Catálogo de produtos.</p>
      </header>

      {products.length === 0 ? (
        <p className="text-muted-foreground">Nenhum produto publicado.</p>
      ) : (
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <li key={product.id}>
              <Link
                href={`/produtos/${product.id}`}
                className="focus-visible:ring-ring block rounded-lg focus-visible:ring-2 focus-visible:outline-none"
              >
                <ProductCard
                  product={product}
                  price={formatPrice(product.price)}
                  stock={stockLevel(product.quantity)}
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
