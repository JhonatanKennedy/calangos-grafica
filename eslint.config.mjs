import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * The Node globals the root scripts touch. Listed explicitly rather than pulled from the
 * `globals` package, so that `no-undef` stays meaningful for plain JavaScript instead of
 * being switched off wholesale.
 */
const NODE_GLOBALS = {
  process: 'readonly',
  console: 'readonly',
  setTimeout: 'readonly',
  clearTimeout: 'readonly',
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.next/**',
      '**/coverage/**',
      '**/next-env.d.ts',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.mjs', '**/*.cjs', '**/*.js'],
    languageOptions: { globals: NODE_GLOBALS },
  },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      // TypeScript already reports undefined identifiers, and it knows about ambient and
      // library types that no hand-maintained globals list would cover.
      'no-undef': 'off',
    },
  },
);
