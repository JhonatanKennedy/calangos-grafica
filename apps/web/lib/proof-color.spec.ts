import { describe, expect, it } from 'vitest';
import { proofColor } from './proof-color';

describe('proofColor', () => {
  it('assigns an ink to every seeded category', () => {
    expect(proofColor('Cartões')).toBe('magenta');
    expect(proofColor('Cartazes')).toBe('yellow');
    expect(proofColor('Banners')).toBe('cyan');
    expect(proofColor('Adesivos')).toBe('magenta');
  });

  it('falls back to the neutral ink for a category the table does not know', () => {
    expect(proofColor('Canecas')).toBe('ink');
  });

  it('is case-sensitive, because the category is data and not a normalised key', () => {
    expect(proofColor('cartões')).toBe('ink');
  });

  it('falls back for an empty category rather than throwing', () => {
    expect(proofColor('')).toBe('ink');
  });
});
