import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { BuyPanel } from '@/components/BuyPanel';
import { CatalogShell } from '@/components/CatalogShell';
import { ProductPlate } from '@/components/ProductPlate';
import { fetchProduct } from '@/lib/catalog';
import type { Product } from '@/lib/contracts';
import { readContactConfig } from '@/lib/contact-config';
import { formatPrice } from '@/lib/format-price';
import { stockLevel } from '@/lib/product-status';
import { productDescription, SITE_NAME } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site-url';
import { productStructuredData, serializeJsonLd } from '@/lib/structured-data';
import { requestOrigin } from '@/lib/request-origin';
import styles from '../../catalog.module.css';

interface ProductPageProps {
  /** Next hands route parameters through as a promise, and this is a Server Component. */
  params: Promise<{ id: string }>;
}

/**
 * The product lookup both `generateMetadata` and the page body need.
 *
 * React's `cache` scopes the result to one render pass, so the two callers share a single request
 * rather than asking the API to describe the same product twice. It lives here, not in `lib/`,
 * because it reads the request's headers through `requestOrigin`.
 */
const getProduct = cache(async (id: string): Promise<Product | null> => {
  const origin = await requestOrigin();

  return fetchProduct(origin, id);
});

/**
 * What a search result or a shared link says about this product.
 *
 * A missing product answers `noindex` and lets the page body call `notFound()`: metadata for an
 * address that does not exist must not advertise it. A catalog fault propagates as it does in the
 * body, so an outage never becomes a product page with no facts.
 */
export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { id } = await params;
  const product = await getProduct(id);

  if (product === null) {
    return { title: 'Prancha não encontrada', robots: { index: false, follow: false } };
  }

  const description = productDescription(product);
  const path = `/produtos/${product.id}`;

  return {
    title: product.name,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: 'website',
      locale: 'pt_BR',
      siteName: SITE_NAME,
      url: path,
      title: product.name,
      description,
    },
    twitter: {
      card: 'summary_large_image',
      title: product.name,
      description,
    },
  };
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
  const product = await getProduct(id);

  if (product === null) {
    notFound();
  }

  const price = formatPrice(product.price);
  const contact = readContactConfig();
  const structuredData = productStructuredData(product, {
    url: absoluteUrl(`/produtos/${product.id}`),
    imageUrl: product.photoUrl === null ? null : absoluteUrl(product.photoUrl),
  });

  return (
    <CatalogShell>
      <main className={styles.main}>
        {/*
         * Structured data repeats what the page shows, from the same `Product` value the plate
         * receives — it cannot drift into describing a different product. The serializer escapes
         * anything that could close the element, because the description is admin-entered text.
         */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }}
        />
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

        {/*
         * Below the plate rather than in its `action` slot: that slot is `aria-hidden`, because
         * on the catalog it only repeats the surrounding link's label, and an interactive control
         * must never sit inside it. Without a WhatsApp number there is no conversation to open,
         * so the panel is absent rather than disabled.
         */}
        {contact.whatsapp !== null && (
          <BuyPanel
            name={product.name}
            price={price}
            stock={product.quantity}
            whatsapp={contact.whatsapp}
          />
        )}
      </main>
    </CatalogShell>
  );
}
