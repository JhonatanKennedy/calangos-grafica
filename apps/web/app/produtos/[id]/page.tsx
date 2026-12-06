import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CatalogShell } from '@/components/CatalogShell';
import { ProductPlate } from '@/components/ProductPlate';
import { fetchProduct } from '@/lib/catalog';
import { formatPrice } from '@/lib/format-price';
import { stockLevel } from '@/lib/product-status';
import { requestOrigin } from '@/lib/request-origin';
import styles from '../../catalog.module.css';

interface ProductPageProps {
  /** Next hands route parameters through as a promise, and this is a Server Component. */
  params: Promise<{ id: string }>;
}

/**
 * One product, by its identifier, presented as a single plate.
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
 *
 * There is no plate number here: the catalog's numbering is the visitor's place in a list, and
 * this page was reached from a link, a search, or a typed address. The rail shows a registration
 * target and the label "prova" instead of inventing an index that is not stable.
 */
export default async function ProductPage({ params }: ProductPageProps) {
  const { id } = await params;
  const origin = await requestOrigin();
  const product = await fetchProduct(origin, id);

  if (product === null) {
    notFound();
  }

  const price = formatPrice(product.price);

  return (
    <CatalogShell>
      <main className={styles.main}>
        <div className={styles.top}>
          <Link className={styles.back} href="/">
            <span aria-hidden="true" className={styles.backArrow} />
            Voltar ao catálogo
          </Link>
          <p className={styles.detailLabel}>prancha avulsa</p>
        </div>

        <ProductPlate
          product={product}
          price={price}
          stock={stockLevel(product.quantity)}
          plate={null}
          headingLevel="h1"
        />
      </main>
    </CatalogShell>
  );
}
