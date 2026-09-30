/**
 * Tailwind 4 is a PostCSS plugin rather than a CLI, and it reads its configuration from the
 * `@theme` block in `app/globals.css`. There is consequently no `tailwind.config.ts`: adding one
 * back would create a second place where tokens are declared.
 */
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
};
