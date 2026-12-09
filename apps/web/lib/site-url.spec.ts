import { describe, expect, it } from 'vitest';
import { buildSiteUrl, joinUrl } from './site-url';

describe('buildSiteUrl', () => {
  it('keeps a valid absolute origin', () => {
    expect(buildSiteUrl('https://catalogo.example.com')).toBe('https://catalogo.example.com');
  });

  it('drops a trailing slash', () => {
    expect(buildSiteUrl('https://catalogo.example.com/')).toBe('https://catalogo.example.com');
  });

  it('trims surrounding whitespace', () => {
    expect(buildSiteUrl('  http://localhost:3000/  ')).toBe('http://localhost:3000');
  });

  it('falls back to the local default when unset', () => {
    expect(buildSiteUrl(undefined)).toBe('http://localhost:3001');
  });

  it('falls back to the local default when empty', () => {
    expect(buildSiteUrl('   ')).toBe('http://localhost:3001');
  });

  it('falls back to the local default when it is not a URL', () => {
    expect(buildSiteUrl('catalogo')).toBe('http://localhost:3001');
  });

  it('falls back to the local default for a protocol other than http or https', () => {
    expect(buildSiteUrl('ftp://catalogo.example.com')).toBe('http://localhost:3001');
  });
});

describe('joinUrl', () => {
  it('resolves a site path against the origin', () => {
    expect(joinUrl('https://catalogo.example.com', '/produtos/1')).toBe(
      'https://catalogo.example.com/produtos/1',
    );
  });

  it('resolves the site root', () => {
    expect(joinUrl('https://catalogo.example.com', '/')).toBe('https://catalogo.example.com/');
  });

  it('leaves an already absolute URL untouched', () => {
    expect(joinUrl('https://catalogo.example.com', 'https://cdn.example.com/photo.jpg')).toBe(
      'https://cdn.example.com/photo.jpg',
    );
  });
});
