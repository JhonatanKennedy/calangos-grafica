import type { MetadataRoute } from 'next';
import { absoluteUrl } from '@/lib/site-url';

/**
 * Rendered per request so the sitemap line follows the runtime's `SITE_URL`, not whatever value
 * happened to be set during the image build.
 */
export const dynamic = 'force-dynamic';

const DISALLOWED_PATHS: readonly string[] = ['/admin', '/api'];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [...DISALLOWED_PATHS],
    },
    sitemap: absoluteUrl('/sitemap.xml'),
  };
}
