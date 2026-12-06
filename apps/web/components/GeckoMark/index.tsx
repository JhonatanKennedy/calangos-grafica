import { cn } from '@/lib/utils';
import styles from './styles.module.css';

interface GeckoMarkProps {
  /** The caller owns the size and placement; the mark owns its shape and ink. */
  className?: string;
}

/**
 * The logo's gecko as a single-ink silhouette.
 *
 * `public/gecko-mark.png` is derived from `docs/logo/Logo.jpeg`: cropped above the wordmark and
 * thresholded to a white-on-transparent mask, so CSS can paint it in the key ink. That is what
 * turns the brand mark into a printer's registration unit instead of a multicolour sticker.
 *
 * It is used twice: at the foot of every plate's number rail, and in the public empty and
 * not-found states. `aria-hidden` in every case — it is a mark, and the text beside it already
 * says what it needs to say.
 */
export function GeckoMark({ className }: GeckoMarkProps) {
  return <span aria-hidden="true" className={cn(styles.mark, className)} />;
}
