import { CONTACT_GREETING, instagramUrl, whatsappUrl } from '@/lib/contact';
import { readContactConfig } from '@/lib/contact-config';
import { InstagramGlyph } from './InstagramGlyph';
import { WhatsAppGlyph } from './WhatsAppGlyph';
import styles from './styles.module.css';

/**
 * The shop's channels, fixed to the sheet's lower corner on every public page.
 *
 * Mounted by `CatalogShell`, which is only used by the public routes; that is the whole admin
 * exclusion. The component reads the configuration itself because the shell owns no data, and a
 * channel that is not configured simply produces no link — there is no placeholder state to
 * forget to remove.
 */
export function ContactDock() {
  const { whatsapp, instagram } = readContactConfig();

  if (whatsapp === null && instagram === null) {
    return null;
  }

  return (
    <nav className={styles.dock} aria-label="Contato">
      {whatsapp !== null && (
        <a
          className={`${styles.link} ${styles.whatsapp}`}
          href={whatsappUrl(whatsapp, CONTACT_GREETING)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com a Calangos Gráfica no WhatsApp"
        >
          <WhatsAppGlyph className={styles.glyph} />
        </a>
      )}

      {instagram !== null && (
        <a
          className={`${styles.link} ${styles.instagram}`}
          href={instagramUrl(instagram)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir o Instagram da Calangos Gráfica"
        >
          <InstagramGlyph className={styles.glyph} />
        </a>
      )}
    </nav>
  );
}
