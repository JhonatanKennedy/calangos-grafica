import type { Metadata } from 'next';
import { Archivo, Bricolage_Grotesque } from 'next/font/google';
import Script from 'next/script';
import type { ReactNode } from 'react';
import { HOME_DESCRIPTION, SITE_NAME, SITE_TITLE } from '@/lib/seo';
import { siteUrl } from '@/lib/site-url';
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

/**
 * The site-wide metadata defaults.
 *
 * `metadataBase` is what lets metadata below this layout speak in site-relative paths — the one
 * definition of the public origin lives in `lib/site-url.ts`. The title template appends the shop
 * name to each page's own title; a page that needs the full title instead opts out with
 * `{ absolute }`, as the admin does. Open Graph and Twitter values are repeated here so a page
 * that exports only its title and description still gets a complete card.
 */
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: SITE_TITLE,
    template: `%s — ${SITE_NAME}`,
  },
  description: HOME_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: HOME_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: SITE_TITLE,
    description: HOME_DESCRIPTION,
  },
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
