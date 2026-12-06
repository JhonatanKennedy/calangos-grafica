import { describe, expect, it } from 'vitest';
import {
  catalogueSummary,
  deleteConfirmation,
  EMPTY_CATALOGUE_MESSAGE,
  publicationActionLabel,
  publicationLabel,
} from './admin-product-list';

describe('publicationLabel', () => {
  it('calls a published product published', () => {
    expect(publicationLabel(true)).toBe('Publicado');
  });

  it('calls an unpublished product a draft rather than the absence of one', () => {
    expect(publicationLabel(false)).toBe('Rascunho');
  });
});

describe('publicationActionLabel', () => {
  it('offers to unhide a product that is visible', () => {
    expect(publicationActionLabel(true)).toBe('Despublicar');
  });

  it('offers to show a product that is hidden', () => {
    expect(publicationActionLabel(false)).toBe('Publicar');
  });

  it('names the action rather than the state, so it is not the badge read twice', () => {
    expect(publicationActionLabel(true)).not.toBe(publicationLabel(true));
    expect(publicationActionLabel(false)).not.toBe(publicationLabel(false));
  });
});

describe('catalogueSummary', () => {
  it('counts nothing as zero products', () => {
    expect(catalogueSummary(0)).toBe('0 produtos');
  });

  it('uses the singular at exactly one', () => {
    expect(catalogueSummary(1)).toBe('1 produto');
  });

  it('uses the plural at two', () => {
    expect(catalogueSummary(2)).toBe('2 produtos');
  });

  it('stays singular-free above one', () => {
    expect(catalogueSummary(11)).toBe('11 produtos');
  });
});

describe('the empty catalogue message', () => {
  it('is a sentence rather than an empty string, so the list is never blank by accident', () => {
    expect(EMPTY_CATALOGUE_MESSAGE.length).toBeGreaterThan(0);
  });
});

describe('deleteConfirmation', () => {
  it('names the product, so the question is about something rather than nothing', () => {
    expect(deleteConfirmation('Cartaz A3')).toContain('Cartaz A3');
  });

  it('says it cannot be undone, because it cannot', () => {
    expect(deleteConfirmation('Cartaz A3')).toContain('não pode ser desfeito');
  });

  it('answers a sentence for a product whose name is empty rather than breaking', () => {
    // Not reachable through the API, which requires a name — asserted so the dialog cannot end up
    // with nothing to show if it ever is.
    expect(deleteConfirmation('')).not.toBe('');
  });
});
