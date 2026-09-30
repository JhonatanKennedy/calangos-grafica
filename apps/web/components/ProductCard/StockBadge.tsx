import type { StockLevel } from '@/lib/product-status';
import { cn } from '@/lib/utils';

/** pt-BR, like every other string a visitor reads. */
const LABELS: Record<StockLevel, string> = {
  out: 'Esgotado',
  low: 'Últimas unidades',
  in: 'Em estoque',
};

/**
 * Lookup tables rather than a chain of conditionals, and keyed by the union rather than by a
 * string: adding a level to `StockLevel` fails to type-check until both tables cover it, which
 * is the check a chain of `if`s would not have given.
 *
 * The tones come from the theme's tokens, not from Tailwind's raw palette, so the badge keeps
 * working when the palette changes and in both themes. `out` is the only state that uses
 * `destructive`, because it is the only one that is bad news rather than a nudge.
 */
const TONES: Record<StockLevel, string> = {
  out: 'bg-destructive/10 text-destructive',
  low: 'bg-primary/10 text-primary',
  in: 'bg-muted text-muted-foreground',
};

interface StockBadgeProps {
  /** The level, already read from the quantity by `lib/product-status.ts`. */
  level: StockLevel;
}

export function StockBadge({ level }: StockBadgeProps) {
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', TONES[level])}>
      {LABELS[level]}
    </span>
  );
}
