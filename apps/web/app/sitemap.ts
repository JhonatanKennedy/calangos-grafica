import type { MetadataRoute } from 'next';
import { fetchCatalog } from '@/lib/catalog';
import { requestOrigin } from '@/lib/request-origin';
import { absoluteUrl } from '@/lib/site-url';

/**
 * Built per request, from the same public endpoint the catalog page reads. The alternative — a
 * sitemap generated during `next build` — would need a running API at build time, which this
 * project deliberately avoids, and could list products that have been unpublished since.
 */
export const dynamic = 'force-dynamic';

const CHANGE_FREQUENCY = 'weekly';
const HOME_PRIORITY = 1;
const PRODUCT_PRIORITY = 0.8;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await requestOrigin();
  const products = await fetchCatalog(origin);

  const productEntries: MetadataRoute.Sitemap = products.map((product) => ({
    url: absoluteUrl(`/produtos/${product.id}`),
    changeFrequency: CHANGE_FREQUENCY,
    priority: PRODUCT_PRIORITY,
  }));

  return [
    {
      url: absoluteUrl('/'),
      changeFrequency: CHANGE_FREQUENCY,
      priority: HOME_PRIORITY,
    },
    ...productEntries,
  ];
}
