import { describe, expect, it } from 'vitest';
import {
  availabilityMessage,
  clampQuantity,
  CONTACT_GREETING,
  INITIAL_QUANTITY,
  instagramUrl,
  normalizeInstagramHandle,
  parseWhatsAppNumber,
  purchaseMessage,
  whatsappUrl,
} from './contact';

/**
 * The parsers sit at a boundary between what a person writes in `.env` and what a URL can carry,
 * so the cases that matter are the ones that look almost right: one digit short, one digit long,
 * an `@` that is easy to copy along.
 */
describe('parseWhatsAppNumber', () => {
  it('keeps an international number written as digits', () => {
    expect(parseWhatsAppNumber('5511999999999')).toBe('5511999999999');
  });

  it('strips the punctuation a person naturally includes', () => {
    expect(parseWhatsAppNumber('+55 (11) 99999-9999')).toBe('5511999999999');
  });

  it('rejects a missing value', () => {
    expect(parseWhatsAppNumber(undefined)).toBeNull();
  });

  it('rejects an empty value', () => {
    expect(parseWhatsAppNumber('')).toBeNull();
  });

  it('rejects fewer than ten digits', () => {
    expect(parseWhatsAppNumber('123456789')).toBeNull();
  });

  it('rejects more than fifteen digits', () => {
    expect(parseWhatsAppNumber('1234567890123456')).toBeNull();
  });

  it('rejects a value with no digits at all', () => {
    expect(parseWhatsAppNumber('calangos')).toBeNull();
  });

  it('rejects punctuation only', () => {
    expect(parseWhatsAppNumber('+ () -')).toBeNull();
  });
});

describe('normalizeInstagramHandle', () => {
  it('removes the leading at sign', () => {
    expect(normalizeInstagramHandle('@calangos.grafica')).toBe('calangos.grafica');
  });

  it('trims surrounding whitespace', () => {
    expect(normalizeInstagramHandle('  calangos  ')).toBe('calangos');
  });

  it('rejects a missing value', () => {
    expect(normalizeInstagramHandle(undefined)).toBeNull();
  });

  it('rejects an empty value', () => {
    expect(normalizeInstagramHandle('   ')).toBeNull();
  });

  it('rejects a handle longer than thirty characters', () => {
    expect(normalizeInstagramHandle('a'.repeat(31))).toBeNull();
  });

  it('rejects a character Instagram does not allow', () => {
    expect(normalizeInstagramHandle('calangos/grafica')).toBeNull();
  });
});

describe('contact links', () => {
  it('addresses the WhatsApp number with the message in the query string', () => {
    expect(whatsappUrl('5511999999999', 'Olá!')).toBe(
      'https://wa.me/5511999999999?text=Ol%C3%A1!',
    );
  });

  it('encodes spaces and line breaks so the message survives the URL', () => {
    const url = whatsappUrl('5511999999999', 'Olá! Quero comprar:\n\nCartaz A3');

    expect(url).toContain('%20');
    expect(url).toContain('%0A');
  });

  it('addresses the Instagram profile by handle', () => {
    expect(instagramUrl('calangos.grafica')).toBe('https://instagram.com/calangos.grafica');
  });
});

describe('purchaseMessage', () => {
  const details = { name: 'Cartaz A3', price: 'R$ 12,50', quantity: 3 };

  it('names the product, its unit price, and the quantity', () => {
    const message = purchaseMessage(details);

    expect(message).toContain('Cartaz A3');
    expect(message).toContain('R$ 12,50');
    expect(message).toContain('3 unidades');
  });

  it('uses the singular unit at one', () => {
    expect(purchaseMessage({ ...details, quantity: 1 })).toContain('1 unidade');
  });

  it('asks the shop to confirm availability and total', () => {
    expect(purchaseMessage(details)).toContain('confirmar a disponibilidade e o total');
  });

  it('carries no computed total', () => {
    const message = purchaseMessage(details);

    expect(message).not.toContain('37,50');
    expect(message.match(/R\$/g)).toHaveLength(1);
  });
});

describe('availabilityMessage', () => {
  it('names the product and asks whether it is available', () => {
    const message = availabilityMessage('Cartaz A3');

    expect(message).toContain('Cartaz A3');
    expect(message).toContain('disponível');
  });

  it('carries no quantity', () => {
    expect(availabilityMessage('Cartaz A3')).not.toContain('Quantidade');
  });
});

describe('clampQuantity', () => {
  it('starts at one unit', () => {
    expect(INITIAL_QUANTITY).toBe(1);
  });

  it('increments below the stock count', () => {
    expect(clampQuantity(1, 'increment', 3)).toBe(2);
  });

  it('stops at the stock count', () => {
    expect(clampQuantity(3, 'increment', 3)).toBe(3);
  });

  it('clamps one above the stock count back to it', () => {
    expect(clampQuantity(4, 'increment', 3)).toBe(3);
  });

  it('stops at one unit when decremented', () => {
    expect(clampQuantity(1, 'decrement', 3)).toBe(1);
  });

  it('clamps below one back to it', () => {
    expect(clampQuantity(0, 'decrement', 3)).toBe(1);
  });

  it('stays at one when only one unit exists', () => {
    expect(clampQuantity(1, 'increment', 1)).toBe(1);
  });
});

describe('purchase message across quantities', () => {
  const details = { name: 'Cartaz A3', price: 'R$ 12,50' };

  it('changes only the quantity line when the quantity changes', () => {
    const oneUnit = purchaseMessage({ ...details, quantity: 1 }).split('\n');
    const twelveUnits = purchaseMessage({ ...details, quantity: 12 }).split('\n');

    const differingLines = oneUnit
      .map((line, position) => (line === twelveUnits[position] ? null : position))
      .filter((position): position is number => position !== null);

    const [onlyDifference] = differingLines;

    expect(oneUnit).toHaveLength(twelveUnits.length);
    expect(differingLines).toHaveLength(1);
    expect(twelveUnits[onlyDifference ?? 0]).toContain('12 unidades');
  });

  it('still carries no computed total at a full-stock quantity', () => {
    const message = purchaseMessage({ ...details, quantity: 12 });

    expect(message).not.toContain('150');
    expect(message.match(/R\$/g)).toHaveLength(1);
  });
});

describe('CONTACT_GREETING', () => {
  it('says where the visitor came from', () => {
    expect(CONTACT_GREETING).toContain('catálogo');
  });
});
