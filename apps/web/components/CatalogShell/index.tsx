import Link from 'next/link';
import type { ReactNode } from 'react';
import { ContactDock } from '@/components/ContactDock';
import { RegistrationMark } from '@/components/RegistrationMark';
import { ColorBar } from './ColorBar';
import styles from './styles.module.css';

interface CatalogShellProps {
  children: ReactNode;
}

/**
 * The public catalog's frame: colour bar, masthead, the scroll trail, and the colophon.
 *
 * It owns no data and no page heading. The brand is the shop; each page supplies its own `h1`,
 * because the catalog's subject and a single product's subject are not the same heading. The
 * shell is applied only to the public pages, which is what keeps the proof-sheet tokens off the
 * admin — the `.catalog` scope in `globals.css` starts here.
 */
export function CatalogShell({ children }: CatalogShellProps) {
  return (
    <div className={`catalog ${styles.page}`}>
      <a className={styles.skip} href="#conteudo">
        Pular para o conteúdo
      </a>

      {/*
       * The signature interaction: a fixed proof strip whose fill follows the document's scroll
       * position. It is CSS-only — `animation-timeline: scroll()` — so it costs no JavaScript and
       * no client component. Browsers without scroll timelines get the static strip underneath.
       */}
      <div className={styles.trail} aria-hidden="true" />

      <ColorBar />

      <header className={styles.masthead}>
        <span className={`${styles.crop} ${styles.cropTopLeft}`} aria-hidden="true" />
        <span className={`${styles.crop} ${styles.cropTopRight}`} aria-hidden="true" />

        <div className={styles.inner}>
          <div className={styles.annotation}>
            <RegistrationMark className={styles.annotationMark} />
            <span className={styles.annotationRule} aria-hidden="true" />
            <span>prova de catálogo</span>
          </div>

          <div className={styles.brandRow}>
            <Link className={styles.brand} href="/" aria-label="Calangos Gráfica — início">
              Calangos <span className={styles.brandSecond}>gráfica</span>
            </Link>

            {/*
             * The only raster the identity ships. The logo is already the wordmark, so repeating
             * it in the alt text would make a screen reader hear the shop's name twice; the
             * brand link beside it is the accessible name.
             */}
            <div className={styles.logoLabel} aria-hidden="true">
              {/* The intrinsic size reserves the square label before the JPEG decodes. */}
              <img className={styles.logo} src="/logo.jpeg" alt="" width={1080} height={1080} />
            </div>
          </div>
        </div>
      </header>

      <div className={styles.content} id="conteudo" tabIndex={-1}>
        {children}
      </div>

      <footer className={styles.colophon}>
        <span className={`${styles.crop} ${styles.cropBottomLeft}`} aria-hidden="true" />
        <span className={`${styles.crop} ${styles.cropBottomRight}`} aria-hidden="true" />

        <ColorBar className={styles.footerBar} />
        <div className={styles.inner}>
          <div className={styles.colophonRow}>
            <p>Calangos Gráfica · catálogo de produtos</p>
            <div className={styles.colophonMeta}>
              <p>marcas de registro</p>
              <p>desenvolvido por Jhonatan Kennedy</p>
            </div>
          </div>
        </div>
      </footer>

      {/*
       * The dock is inside the shell rather than the root layout: the shell is the public
       * surface, so the admin never renders it.
       */}
      <ContactDock />
    </div>
  );
}
