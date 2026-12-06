import type { ReactNode } from 'react';
import { GeckoMark } from '@/components/GeckoMark';
import type { Product } from '@/lib/contracts';
import { proofColor } from '@/lib/proof-color';
import type { StockLevel } from '@/lib/product-status';
import { PlateMedia } from './PlateMedia';
import { StockStamp } from './StockStamp';
import styles from './styles.module.css';

const PLATE_DIGITS = 2;

function formatPlateNumber(plate: number): string {
  return String(plate).padStart(PLATE_DIGITS, '0');
}

interface ProductPlateProps {
  product: Product;
  /** The price as a person reads it, already formatted by `lib/format-price.ts`. */
  price: string;
  /** The stock level, already read from the quantity by `lib/product-status.ts`. */
  stock: StockLevel;
  /** 1-based position in the catalog, or `null` on a single product's own page. */
  plate: number | null;
  /**
   * The page decides the product name's heading level: an `h2` under the catalog's `h1`, an `h1`
   * when the product is the page. A heading level is semantics, not a style, so it is the one
   * thing this presentational component is told to switch on.
   */
  headingLevel: 'h1' | 'h2';
  /**
   * A slot for the affordance the composing page wants — the catalog puts "abrir prancha" here,
   * a product's own page puts nothing. A slot rather than a boolean so this component never has
   * to know which context it is in.
   */
  action?: ReactNode;
}

/**
 * One product as a numbered plate on a proof sheet.
 *
 * The plate owns no rule: price and stock level arrive already decided. It is not a link; the
 * page that wants one wraps the plate, which keeps the plate usable on a page that does not
 * navigate. Category, price, and stock are the three questions the catalog exists to answer.
 */
export function ProductPlate({
  product,
  price,
  stock,
  plate,
  headingLevel,
  action,
}: ProductPlateProps) {
  const Heading = headingLevel;
  const ink = proofColor(product.category);

  return (
    <article className={styles.plate}>
      <div className={styles.body}>
        <div className={styles.rail}>
          <div className={styles.railHead}>
            <span className={styles.railLabel}>{plate === null ? 'prova' : 'prancha'}</span>
            {plate !== null && <span className={styles.number}>{formatPlateNumber(plate)}</span>}
          </div>
          {/*
           * The brand's registration mark. It carries no state — the stamp does that — but it
           * closes the rail and ties every plate to the same key ink.
           */}
          <GeckoMark className={styles.geckoMark} />
        </div>

        <PlateMedia src={product.photoUrl} alt={product.name} color={ink} />

        <div className={styles.info}>
          <div className={styles.stampRow}>
            <StockStamp level={stock} />
          </div>

          <Heading className={styles.name}>{product.name}</Heading>

          {product.description !== null && (
            <p className={styles.description}>{product.description}</p>
          )}

          {/*
           * The spec line carries the three questions a customer signs off on — category, price,
           * stock — as ruled rows, rather than lifting the category into an eyebrow above the
           * name. The stamp above states availability at a glance; the row below states it as a
           * number.
           */}
          <dl className={styles.specs}>
            <div className={styles.spec}>
              <dt>categoria</dt>
              <dd>{product.category}</dd>
            </div>
            <div className={styles.spec}>
              <dt>preço</dt>
              <dd className={styles.price}>{price}</dd>
            </div>
            <div className={styles.spec}>
              <dt>estoque</dt>
              <dd>{product.quantity} un.</dd>
            </div>
          </dl>

          {action !== undefined && (
            <div className={styles.action} aria-hidden="true">
              {action}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
