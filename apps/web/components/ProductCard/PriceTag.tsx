interface PriceTagProps {
  /** The price as a person reads it, already formatted. */
  price: string;
}

/**
 * Displays a price it was given. It does not know what currency the value is in, or that the
 * value is money at all — `lib/format-price.ts` is the only place that knows.
 */
export function PriceTag({ price }: PriceTagProps) {
  return <span className="text-lg font-semibold tabular-nums">{price}</span>;
}
