import type { StockLevel } from '@/lib/product-status';
import { cn } from '@/lib/utils';
import styles from './styles.module.css';

/** pt-BR, like every other string a visitor reads. */
const LABELS: Record<StockLevel, string> = {
  out: 'Esgotado',
  low: 'Últimas unidades',
  in: 'Em estoque',
};

/**
 * Lookup tables keyed by the union, so adding a level fails to type-check until both the label
 * and the stamp treatment exist. The treatments differ in field as well as in colour: out of
 * stock is the solid key-ink block (the final answer), low stock is the yellow field (the nudge),
 * and in stock recedes to a double-ruled cyan label.
 */
const TONES: Record<StockLevel, string | undefined> = {
  out: styles.out,
  low: styles.low,
  in: styles.in,
};

interface StockStampProps {
  /** The level, already read from the quantity by `lib/product-status.ts`. */
  level: StockLevel;
}

/**
 * Stock as a rubber-stamped state, not a pill.
 *
 * The slight rotations are the point: a stamp is applied by hand and never lands square. They
 * are small enough to read as a print artefact rather than as a broken alignment.
 */
export function StockStamp({ level }: StockStampProps) {
  return <span className={cn(styles.stamp, TONES[level])}>{LABELS[level]}</span>;
}
