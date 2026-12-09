import { describe, expect, it } from 'vitest';
import type { Product } from './contracts';
import { HOME_DESCRIPTION, metaDescription, productDescription } from './seo';

const DESCRIPTION_LIMIT = 160;

function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: '0f2b1c7a-6d3e-4a51-9b8c-1e2f3a4b5c60',
    name: 'Cartaz A3',
    description: 'Impressão em papel couché 300g, colorida, frente.',
    price: '12.50',
    photoUrl: null,
    quantity: 40,
    category: 'Cartazes',
    ...overrides,
  };
}

describe('metaDescription', () => {
  it('collapses whitespace from stored prose', () => {
    expect(metaDescription('  Impressão\n\nem papel\tcouché  ', 'fallback')).toBe(
      'Impressão em papel couché',
    );
  });

  it('uses the fallback when the text is null', () => {
    expect(metaDescription(null, 'fallback')).toBe('fallback');
  });

  it('uses the fallback when the text is empty', () => {
    expect(metaDescription('', 'fallback')).toBe('fallback');
  });

  it('uses the fallback when the text is only whitespace', () => {
    expect(metaDescription(' \n\t ', 'fallback')).toBe('fallback');
  });

  it('keeps a description exactly at the limit unchanged', () => {
    const text = 'a'.repeat(DESCRIPTION_LIMIT);

    expect(metaDescription(text, 'fallback')).toBe(text);
  });

  it('marks a single word longer than the limit as truncated', () => {
    const result = metaDescription('a'.repeat(DESCRIPTION_LIMIT + 1), 'fallback');

    expect(result.endsWith('…')).toBe(true);
    expect(result.startsWith('a'.repeat(DESCRIPTION_LIMIT))).toBe(true);
  });

  it('cuts a long description at a word boundary', () => {
    const words = Array.from({ length: 40 }, (_, index) => `palavra${index}`);
    const text = words.join(' ');
    const result = metaDescription(text, 'fallback');
    const content = result.slice(0, -1);

    expect(result.endsWith('…')).toBe(true);
    expect(text.startsWith(content)).toBe(true);
    expect(text[content.length]).toBe(' ');
  });

  it('does not add an ellipsis to a short description', () => {
    expect(metaDescription('Cartaz A3 colorido.', 'fallback')).toBe('Cartaz A3 colorido.');
  });
});

describe('productDescription', () => {
  it('uses the stored description when the product has one', () => {
    expect(productDescription(makeProduct())).toBe(
      'Impressão em papel couché 300g, colorida, frente.',
    );
  });

  it('composes a sentence from name and category when the description is null', () => {
    expect(productDescription(makeProduct({ description: null }))).toBe(
      'Cartaz A3 — Cartazes na Calangos Gráfica.',
    );
  });

  it('composes the fallback when the description is empty', () => {
    expect(productDescription(makeProduct({ description: '' }))).toBe(
      'Cartaz A3 — Cartazes na Calangos Gráfica.',
    );
  });

  it('truncates a description longer than the limit', () => {
    const product = makeProduct({ description: 'descrição '.repeat(40) });

    expect(productDescription(product).endsWith('…')).toBe(true);
  });
});

describe('home description', () => {
  it('stays within the search-engine display limit', () => {
    expect(HOME_DESCRIPTION.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT);
  });
});
