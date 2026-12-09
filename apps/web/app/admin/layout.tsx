import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AdminProviders } from './providers';

/**
 * The console's shell: a server component, deliberately.
 *
 * Everything that needs a browser — the Query cache, the session hook, the forms — sits below
 * `AdminProviders`, which is the client boundary. Keeping this file on the server means the admin
 * tree is only pulled into the client bundle for the requests that actually reach `/admin`, which
 * is what `CLAUDE.md` asks for when it says public visitors must never download admin code.
 *
 * The provider is mounted here and not in the root layout for the same reason from the other side:
 * a visitor who never opens `/admin` never fetches TanStack Query at all.
 *
 * ## Where the guard is
 *
 * There is no session check in this file, and that is not an omission either. The session lives in
 * an `HttpOnly` cookie that no script — this layout included — can read, so a server component
 * cannot check it before rendering, and a client component cannot check it at all without asking
 * the server. The check is therefore a *request* rather than a route guard: the console asks
 * `GET /api/admin/auth/me`, and a `401` is what sends the visitor to the sign-in page (task 4.9).
 * The API refuses every admin request regardless, so this is a matter of which screen is shown,
 * never of whether the data is protected.
 */
export const metadata: Metadata = {
  // `absolute` opts out of the root layout's site-name template: this string is already the full
  // title, and letting the template append the shop name again would read as a mistake.
  title: { absolute: 'Calangos Gráfica — Administração' },
  // The console is for one person and is not a page to be found. Next renders `noindex` for the
  // whole tree without asking each route to remember it.
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AdminProviders>
      <main className="mx-auto min-h-screen w-full max-w-5xl px-4 py-8">{children}</main>
    </AdminProviders>
  );
}
