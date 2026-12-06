import Link from 'next/link';
import { ADMIN_PRODUCTS_ROUTE } from '@/lib/admin-routes';
import { CreateProductForm } from '@/components/CreateProductForm';

/**
 * Registering a product.
 *
 * A server component holding the heading and the way back, with the form as the client leaf — the
 * arrangement every console page uses. Like the rest of the console, it is client-side rendered
 * where it matters: this page fetches nothing on the server, because the session cookie is
 * `HttpOnly` and the console reads its data through the query cache.
 */
export default function NewProductPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <Link
          href={ADMIN_PRODUCTS_ROUTE}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Voltar aos produtos
        </Link>

        <h1 className="text-2xl font-semibold">Novo produto</h1>
        <p className="text-muted-foreground text-sm">
          O produto só aparece no catálogo depois de publicado.
        </p>
      </header>

      <CreateProductForm />
    </div>
  );
}
