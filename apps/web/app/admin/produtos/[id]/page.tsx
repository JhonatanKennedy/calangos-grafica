import Link from 'next/link';
import { ADMIN_PRODUCTS_ROUTE } from '@/lib/admin-routes';
import { EditProductForm } from '@/components/EditProductForm';

interface EditProductPageProps {
  /** Next hands route parameters through as a promise, and this is a Server Component. */
  params: Promise<{ id: string }>;
}

/**
 * Changing one product.
 *
 * The identifier is passed straight through to the client component, which is what asks the API for
 * it. Nothing is looked up here: this page is auth-guarded by the API rather than by Next, so a
 * product fetched on the server would be a fetch that had to carry a cookie the server side of this
 * app cannot read.
 *
 * A malformed identifier is not rejected here either. The API answers `400` for one that cannot be
 * an identifier and `404` for one belonging to no product, both of which the form reports as a
 * product it could not load — which is the one thing the person can act on.
 */
export default async function EditProductPage({ params }: EditProductPageProps) {
  const { id } = await params;

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href={ADMIN_PRODUCTS_ROUTE}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Voltar aos produtos
        </Link>

        <h1 className="text-2xl font-semibold">Editar produto</h1>
        <p className="text-muted-foreground text-sm">
          Só o que você alterar é enviado; o resto permanece como está.
        </p>
      </header>

      <EditProductForm id={id} />
    </div>
  );
}
