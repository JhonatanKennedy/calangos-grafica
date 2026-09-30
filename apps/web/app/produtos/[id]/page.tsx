import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ProductCard } from '@/components/ProductCard';
import { fetchProduct } from '@/lib/catalog';
import { formatPrice } from '@/lib/format-price';
import { stockLevel } from '@/lib/product-status';
import { requestOrigin } from '@/lib/request-origin';

interface ProductPageProps {
  /** Next hands route parameters through as a promise, and this is a Server Component. */
  params: Promise<{ id: string }>;
}

/**
 * One product, by its identifier.
 *
 * `fetchProduct` resolves to `null` whenever the API says there is no product at this address, and
 * this file does one thing with that: calls Next's `notFound()`. Which of the API's two rejections
 * produced the `null` is not visible here, and that is the point — an identifier belonging to no
 * published product, one belonging to no product at all, and one that is not a well-formed
 * identifier are the same fact to the person who typed the address.
 *
 * Anything else stays an exception: a catalog that answers not-found while the API is down is
 * harder to notice than one that fails. The rule for which answers count as "no product" lives in
 * `lib/catalog.ts`, so this page needs no branch for it.
 */
export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const origin = await requestOrigin();
  const product = await fetchProduct(origin, id);

  if (product === null) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-3xl space-y-6 p-8">
      <Link
        href="/"
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring text-sm focus-visible:ring-2 focus-visible:outline-none"
      >
        ← Voltar ao catálogo
      </Link>

      <ProductCard
        product={product}
        price={formatPrice(product.price)}
        stock={stockLevel(product.quantity)}
      />
    </main>
  );
}
