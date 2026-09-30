import type { Product } from '@calangos/shared';
import type { StockLevel } from '@/lib/product-status';
import { PriceTag } from './PriceTag';
import { ProductImage } from './ProductImage';
import { StockBadge } from './StockBadge';

interface ProductCardProps {
  product: Product;
  /**
   * The price as a person reads it, already formatted by `lib/format-price.ts`. A string rather
   * than the API's own `price` so the card decides nothing about money — which is what lets the
   * admin panel reuse it later with a different formatting rule, or with none.
   */
  price: string;
  /** The stock level, already read from the quantity by `lib/product-status.ts`. */
  stock: StockLevel;
}

/**
 * One product, presented. It owns no rule: what it is given, it shows.
 *
 * There is no link here on purpose. Navigation belongs to the page that composes the card, so
 * the card stays usable in a context that does not navigate — the admin list, eventually — and
 * a route never has to be threaded through a component that has no opinion about it.
 */
export function ProductCard({ product, price, stock }: ProductCardProps) {
  return (
    <article className="bg-card text-card-foreground flex flex-col overflow-hidden rounded-lg border">
      <ProductImage src={product.photoUrl} alt={product.name} />

      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-muted-foreground text-xs tracking-wide uppercase">{product.category}</p>
        <h2 className="leading-tight font-semibold">{product.name}</h2>

        {product.description !== null && (
          <p className="text-muted-foreground text-sm">{product.description}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          <PriceTag price={price} />
          <StockBadge level={stock} />
        </div>
      </div>
    </article>
  );
}
