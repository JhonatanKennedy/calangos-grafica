import type { Metadata } from 'next';
import { Archivo, Bricolage_Grotesque } from 'next/font/google';
import Script from 'next/script';
import type { ReactNode } from 'react';
import './globals.css';

/**
 * The public catalog's two voices: a display face with enough character to carry a masthead and
 * a plate number, and a text face whose tabular figures keep spec lines aligned.
 *
 * Both are exposed as variables rather than applied as a `className` on `<body>`, because the
 * admin is a separate surface and must not inherit the catalog's typography. `CatalogShell` is
 * the only thing that reads them.
 */
const display = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
});

const body = Archivo({
  subsets: ['latin'],
  variable: '--font-body',
  display: 'swap',
});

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
    <html lang="pt-BR" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        {/*
         * `next/script`, not a bare `<script>`: React does not execute a script element it
         * renders on the client, and `beforeInteractive` places this in the initial HTML head,
         * before first paint, which is the whole point of setting the class here.
         */}
        <Script
          id="theme-bootstrap"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }}
        />
        {children}
      </body>
    </html>
  );
}
