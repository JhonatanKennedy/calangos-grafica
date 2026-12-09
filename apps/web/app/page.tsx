import Link from 'next/link';
import type { Metadata } from 'next';
import { CatalogShell } from '@/components/CatalogShell';
import { GeckoMark } from '@/components/GeckoMark';
import { ProductPlate } from '@/components/ProductPlate';
import { catalogIndex } from '@/lib/catalog-index';
import { fetchCatalog } from '@/lib/catalog';
import { formatPrice } from '@/lib/format-price';
import { stockLevel } from '@/lib/product-status';
import { requestOrigin } from '@/lib/request-origin';
import { HOME_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/seo';
import styles from './catalog.module.css';

const INDEX_DIGITS = 2;

function twoDigits(value: number): string {
  return String(value).padStart(INDEX_DIGITS, '0');
}

/**
 * The catalog's own metadata. `absolute` is deliberate: this page sits in the same route segment as
 * the root layout, so the layout's title template does not apply to it — writing the full title
 * here keeps the home page's title identical to the site default rather than depending on where
 * Next applies the template. Open Graph values are likewise written in full.
 */
export const metadata: Metadata = {
  title: { absolute: SITE_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: SITE_NAME,
    url: '/',
    title: SITE_TITLE,
    description: HOME_DESCRIPTION,
  },
};

/**
 * The catalog, rendered on the server as a proof sheet.
 *
 * The fetch goes through this server's own origin, so it travels the same `/api/:path*` rewrite
 * the browser uses and the API's location stays defined in one file. Reading the request headers
 * to build that origin is also what keeps the fetch from running during `next build`, where no
 * API is listening — `npm run build` needs no infrastructure, which is the property design D9
 * chose.
 *
 * A Server Component with no `'use client'`: the plates below are in the HTML a crawler receives,
 * not filled in afterwards by a browser. Price formatting and the stock level are decided here,
 * so the plate renders exactly what it is given.
 */
export default async function CatalogPage() {
  const origin = await requestOrigin();
  const products = await fetchCatalog(origin);
  const index = catalogIndex(products);

  return (
    <CatalogShell>
      <main className={styles.main}>
        <div className={styles.indexHead}>
          <div>
            <h1 className={styles.indexTitle}>Catálogo de produtos</h1>
            {index.length > 0 && (
              <p className={styles.indexLine}>
                {index.map((entry, position) => (
                  <span key={entry.category}>
                    {position > 0 && <span aria-hidden="true"> · </span>}
                    {entry.category}{' '}
                    <span aria-hidden="true" className={styles.indexCount}>
                      ×{entry.count}
                    </span>
                  </span>
                ))}
              </p>
            )}
          </div>

          <p className={styles.total}>
            {twoDigits(products.length)} {products.length === 1 ? 'prancha' : 'pranchas'}
          </p>
        </div>

        {products.length === 0 ? (
          <div className={styles.empty}>
            <GeckoMark className={styles.emptyGecko} />
            <p>Nenhum produto publicado.</p>
          </div>
        ) : (
          <ol className={styles.plates}>
            {products.map((product, position) => (
              <li key={product.id}>
                <Link
                  className={styles.plateLink}
                  href={`/produtos/${product.id}`}
                  aria-label={`Abrir prancha de ${product.name}`}
                >
                  <ProductPlate
                    product={product}
                    price={formatPrice(product.price)}
                    stock={stockLevel(product.quantity)}
                    plate={position + 1}
                    headingLevel="h2"
                    action={
                      <span>
                        abrir prancha
                        <span className={styles.actionArrow} />
                      </span>
                    }
                  />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </main>
    </CatalogShell>
  );
}
