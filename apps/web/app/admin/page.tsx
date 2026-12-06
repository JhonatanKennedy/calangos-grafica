import Link from 'next/link';
import { ADMIN_NEW_PRODUCT_ROUTE } from '@/lib/admin-routes';
import { AdminProductList } from '@/components/AdminProductList';
import { Button } from '@/components/ui/button';

/**
 * The console's home: the product list.
 *
 * A server component that renders one client component, which is the arrangement `CLAUDE.md` asks
 * for — the heading is static HTML, and `'use client'` starts at the list, which is the leaf that
 * genuinely needs the browser. Nothing here reads a session, because nothing on the server can:
 * the cookie is `HttpOnly`. The list itself is what discovers a refusal, by making a request.
 */
export default function AdminProductsPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold">Produtos</h1>
            <p className="text-muted-foreground text-sm">
              Todo o catálogo, incluindo os rascunhos que os visitantes não veem.
            </p>
          </div>

          {/* The button is the link: shadcn's way of putting one inside the other, so the whole
              control is a single anchor rather than a button with a click handler. */}
          <Button asChild>
            <Link href={ADMIN_NEW_PRODUCT_ROUTE}>Novo produto</Link>
          </Button>
        </div>
      </header>

      <AdminProductList />
    </div>
  );
}
