import { describe, expect, it } from 'vitest';
import type { Product } from './contracts';
import { productStructuredData, serializeJsonLd } from './structured-data';

const PRODUCT_URL = 'https://catalogo.example.com/produtos/0f2b1c7a-6d3e-4a51-9b8c-1e2f3a4b5c60';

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

describe('productStructuredData', () => {
  it('describes the product with the stored facts', () => {
    const data = productStructuredData(makeProduct(), { url: PRODUCT_URL, imageUrl: null });

    expect(data['@type']).toBe('Product');
    expect(data.name).toBe('Cartaz A3');
    expect(data.category).toBe('Cartazes');
    expect(data.description).toBe('Impressão em papel couché 300g, colorida, frente.');
  });

  it('copies the stored price unchanged, in reais', () => {
    const data = productStructuredData(makeProduct({ price: '7.50' }), {
      url: PRODUCT_URL,
      imageUrl: null,
    });

    expect(data.offers).toMatchObject({
      '@type': 'Offer',
      price: '7.50',
      priceCurrency: 'BRL',
      url: PRODUCT_URL,
    });
  });

  it('reports an available product as in stock', () => {
    const data = productStructuredData(makeProduct({ quantity: 1 }), {
      url: PRODUCT_URL,
      imageUrl: null,
    });

    expect(data.offers).toMatchObject({ availability: 'https://schema.org/InStock' });
  });

  it('reports a zero count as out of stock', () => {
    const data = productStructuredData(makeProduct({ quantity: 0 }), {
      url: PRODUCT_URL,
      imageUrl: null,
    });

    expect(data.offers).toMatchObject({ availability: 'https://schema.org/OutOfStock' });
  });

  it('reports a negative count as out of stock', () => {
    const data = productStructuredData(makeProduct({ quantity: -3 }), {
      url: PRODUCT_URL,
      imageUrl: null,
    });

    expect(data.offers).toMatchObject({ availability: 'https://schema.org/OutOfStock' });
  });

  it('omits the description when the product has none', () => {
    const data = productStructuredData(makeProduct({ description: null }), {
      url: PRODUCT_URL,
      imageUrl: null,
    });

    expect('description' in data).toBe(false);
  });

  it('omits the image when the product has no photo', () => {
    const data = productStructuredData(makeProduct(), { url: PRODUCT_URL, imageUrl: null });

    expect('image' in data).toBe(false);
  });

  it('lists the absolute image when one is supplied', () => {
    const imageUrl = 'https://cdn.example.com/cartaz.jpg';
    const data = productStructuredData(makeProduct({ photoUrl: imageUrl }), {
      url: PRODUCT_URL,
      imageUrl,
    });

    expect(data.image).toEqual([imageUrl]);
  });

  it('does not mutate the product it reads', () => {
    const product = makeProduct();
    const snapshot = structuredClone(product);

    productStructuredData(product, { url: PRODUCT_URL, imageUrl: null });

    expect(product).toEqual(snapshot);
  });
});

describe('serializeJsonLd', () => {
  it('round-trips through JSON.parse', () => {
    const value = { name: 'Cartaz A3', price: '12.50' };

    expect(JSON.parse(serializeJsonLd(value))).toEqual(value);
  });

  it('prevents a description from closing the script element', () => {
    const value = { description: 'Papel </script><script>alert(1)</script>' };
    const serialized = serializeJsonLd(value);

    expect(serialized).not.toContain('</script>');
    expect(serialized).toContain('\\u003c/script\\u003e');
    expect(JSON.parse(serialized)).toEqual(value);
  });

  it('escapes JavaScript line separators', () => {
    const serialized = serializeJsonLd({ note: 'a\u2028b\u2029c' });

    expect(serialized).not.toContain('\u2028');
    expect(serialized).not.toContain('\u2029');
  });
});
