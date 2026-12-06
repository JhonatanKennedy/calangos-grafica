import { RegistrationMark } from '@/components/RegistrationMark';
import type { ProofColor } from '@/lib/proof-color';
import { cn } from '@/lib/utils';
import styles from './styles.module.css';

/*
 * `string | undefined` because the project enables `noUncheckedIndexedAccess` and a CSS module's
 * exports are index signatures: the type cannot prove a given class exists. `cn` drops an
 * undefined entry, so a renamed class degrades to no field rather than to the literal
 * "undefined" in the DOM.
 */
const FIELDS: Record<ProofColor, string | undefined> = {
  magenta: styles.fieldMagenta,
  cyan: styles.fieldCyan,
  yellow: styles.fieldYellow,
  ink: styles.fieldInk,
};

interface PlateMediaProps {
  src: string | null;
  alt: string;
  color: ProofColor;
}

/**
 * The plate's image field: the photo when there is one, and a printed colour field when there is
 * not.
 *
 * The empty case is not a grey box. It is the category's ink with a registration target on it,
 * which reads as a proof sheet's image area rather than as a broken image. It stays `aria-hidden`
 * because the product name is the next thing in the reading order — a product without a photo is
 * not a product called "no image".
 *
 * A plain `<img>` rather than `next/image`, for the reason the old card documented: `photoUrl` is
 * free text an admin types, so the remote hosts are not knowable at build time.
 */
export function PlateMedia({ src, alt, color }: PlateMediaProps) {
  if (src === null) {
    return (
      <div className={cn(styles.media, styles.empty, FIELDS[color])} aria-hidden="true">
        <RegistrationMark className={styles.emptyMark} />
      </div>
    );
  }

  return (
    <div className={styles.media}>
      <img className={styles.photo} src={src} alt={alt} />
    </div>
  );
}
