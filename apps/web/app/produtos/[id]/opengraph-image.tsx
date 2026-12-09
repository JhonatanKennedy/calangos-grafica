import { ImageResponse } from 'next/og';
import { OgCard } from '@/components/OgCard';
import { fetchProduct } from '@/lib/catalog';
import { formatPrice } from '@/lib/format-price';
import { requestOrigin } from '@/lib/request-origin';

export const alt = 'Prancha do catálogo Calangos Gráfica';

export const size = { width: 1200, height: 630 };

export const contentType = 'image/png';

interface ProductImageProps {
  params: Promise<{ id: string }>;
}

/**
 * The card a product link unfurls with.
 *
 * A product that does not exist publicly gets the generic catalog card rather than a second
 * product's facts. A catalog fault is not caught: `fetchProduct` throws, the route answers with an
 * error, and the failure stays visible — the same rule the page follows.
 */
export default async function ProductOpengraphImage({ params }: ProductImageProps) {
  const { id } = await params;
  const origin = await requestOrigin();
  const product = await fetchProduct(origin, id);

  if (product === null) {
    return new ImageResponse(
      <OgCard
        eyebrow="CATÁLOGO DE PRODUTOS"
        title="Prancha não encontrada"
        meta="Calangos Gráfica"
      />,
      { ...size },
    );
  }

  const meta = `${product.category} · ${formatPrice(product.price)}`;

  return new ImageResponse(<OgCard eyebrow="PRANCHA" title={product.name} meta={meta} />, {
    ...size,
  });
}
