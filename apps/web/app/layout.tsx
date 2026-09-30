import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Calangos Gráfica',
  description: 'Catálogo de produtos da Calangos Gráfica',
};

/**
 * Applies the `dark` class before first paint, so a dark-preference visitor never sees a white
 * flash. Dark mode is class-based rather than a `prefers-color-scheme` media query so that the
 * admin can offer an explicit toggle later; until that toggle exists, the system preference is
 * the only input and this is the only place the class is set.
 */
const THEME_BOOTSTRAP = `
try {
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
    document.documentElement.classList.add('dark');
  }
} catch {
  // An unreadable media query is not worth failing the document over; light remains the default.
}
`;

/**
 * The root layout is deliberately empty of providers. `QueryClientProvider` belongs in
 * `app/admin/layout.tsx`: mounting it here would ship the admin's server-state library to every
 * public visitor.
 */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
