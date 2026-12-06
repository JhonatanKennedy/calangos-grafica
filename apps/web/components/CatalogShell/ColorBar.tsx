import { cn } from '@/lib/utils';
import styles from './styles.module.css';

interface ColorBarProps {
  className?: string;
}

/**
 * The printer's colour bar, rebuilt from the catalog's five inks.
 *
 * Segment widths are uneven on purpose: an even strip reads as a progress bar, while uneven
 * patches read as a measured control strip. It is decorative, so it is `aria-hidden`; the ink
 * names it encodes are not information the visitor needs.
 */
export function ColorBar({ className }: ColorBarProps) {
  return (
    <div className={cn(styles.bar, className)} aria-hidden="true">
      <span className={styles.seg1} />
      <span className={styles.seg2} />
      <span className={styles.seg3} />
      <span className={styles.seg4} />
      <span className={styles.seg5} />
      <span className={styles.seg6} />
      <span className={styles.seg7} />
      <span className={styles.seg8} />
    </div>
  );
}
