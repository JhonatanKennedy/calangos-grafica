import { ImageResponse } from 'next/og';
import { OgCard } from '@/components/OgCard';
import { SITE_NAME } from '@/lib/seo';

export const alt = `${SITE_NAME} — catálogo de produtos`;

export const size = { width: 1200, height: 630 };

export const contentType = 'image/png';

/**
 * The card a catalog link unfurls with. It carries no per-request data, so it is the one card that
 * could be cached at the CDN edge; today the route is regenerated with the rest of the site.
 */
export default function OpengraphImage() {
  return new ImageResponse(
    <OgCard
      eyebrow="CATÁLOGO DE PRODUTOS"
      title={SITE_NAME}
      meta="cartazes · banners · cartões · adesivos"
    />,
    { ...size },
  );
}
