import Link from 'next/link';
import { CatalogShell } from '@/components/CatalogShell';
import { GeckoMark } from '@/components/GeckoMark';
import styles from '../../catalog.module.css';

/**
 * The public 404 for a product address, scoped to this route segment so the admin's own
 * not-found surface is untouched.
 *
 * It says only what is true — the address does not match a published product — rather than
 * guessing whether the identifier was mistyped, unpublished, or never existed. From the
 * visitor's side those are the same fact.
 */
export default function ProductNotFound() {
  return (
    <CatalogShell>
      <main className={styles.main}>
        <div className={styles.empty}>
          <GeckoMark className={styles.emptyGecko} />
          <h1 className={styles.emptyTitle}>Prancha não encontrada</h1>
          <p>O endereço não corresponde a nenhum produto publicado.</p>
          <Link className={styles.back} href="/">
            <span aria-hidden="true" className={styles.backArrow} />
            Voltar ao catálogo
          </Link>
        </div>
      </main>
    </CatalogShell>
  );
}
