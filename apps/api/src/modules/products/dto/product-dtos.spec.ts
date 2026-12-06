import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { VALIDATION_PIPE_OPTIONS } from '../../../bootstrap';
import { CreateProductDto } from './create-product.dto';
import { UpdateProductDto } from './update-product.dto';

/**
 * The write contract, checked where it is declared rather than over HTTP.
 *
 * A DTO is a pure function of a payload — no container, no port, no database — so this is a unit
 * test, and the boundaries are what it is for: `0`, the price pattern's edges, an absent versus a
 * null field. The `ValidationPipe` settings come from `bootstrap.ts` rather than being restated,
 * because most of what is asserted here *is* those settings: `whitelist` and
 * `forbidNonWhitelisted` are what refuse a field the contract does not name.
 *
 * What this file cannot see is the consequence — that a `400` leaves the database unchanged, that
 * a stored product comes back through the mapper. Those are the integration tests' business.
 */

/** A body that satisfies `CreateProductDto`, so every test below can vary one thing about it. */
const VALID_CREATE = {
  name: 'Cartaz A3',
  price: '12.50',
  quantity: 5,
  category: 'Cartazes',
};

/**
 * The properties a payload fails on, in the order `class-validator` reports them.
 *
 * The names rather than the messages: a message is wording and will be edited, while "this payload
 * is refused on `price`" is the contract. A payload that is accepted produces an empty list, which
 * is what the accepted-boundary tests assert.
 */
async function failures<T extends object>(
  metatype: new () => T,
  payload: unknown,
): Promise<string[]> {
  const errors = await validate(plainToInstance(metatype, payload), VALIDATION_PIPE_OPTIONS);

  return errors.map((error) => error.property);
}

describe('CreateProductDto', () => {
  it('accepts a body with every required field', async () => {
    expect(await failures(CreateProductDto, VALID_CREATE)).toEqual([]);
  });

  it('accepts a body that also carries the optional fields', async () => {
    const payload = {
      ...VALID_CREATE,
      description: 'Papel couché 300g.',
      photoUrl: 'https://example.test/cartaz.jpg',
      published: true,
    };

    expect(await failures(CreateProductDto, payload)).toEqual([]);
  });

  it.each(['name', 'price', 'quantity', 'category'])('requires %s', async (field) => {
    const payload: Record<string, unknown> = { ...VALID_CREATE };
    delete payload[field];

    expect(await failures(CreateProductDto, payload)).toContain(field);
  });

  it('requires nothing it calls optional', async () => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, published: undefined })).toEqual([]);
  });

  it('refuses a field the contract does not name', async () => {
    const payload = { ...VALID_CREATE, cost: '4.00' };

    expect(await failures(CreateProductDto, payload)).toContain('cost');
  });

  it('refuses an empty name', async () => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, name: '' })).toContain('name');
  });

  it('accepts a null description and a null photo', async () => {
    const payload = { ...VALID_CREATE, description: null, photoUrl: null };

    expect(await failures(CreateProductDto, payload)).toEqual([]);
  });
});

describe('CreateProductDto accepts exactly the prices a Decimal(10, 2) can hold', () => {
  it.each(['0', '12', '12.5', '12.50', '12345678.99'])('accepts %s', async (price) => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, price })).toEqual([]);
  });

  it.each([
    ['more than two decimals', '12.555'],
    ['a comma for the decimal separator', '12,50'],
    ['more than eight integer digits', '123456789'],
    ['nothing at all', ''],
    ['letters', 'abc'],
    ['a leading plus sign', '+12.50'],
    ['a negative figure', '-12.50'],
  ])('refuses %s', async (_description, price) => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, price })).toContain('price');
  });

  it('refuses a JSON number, so a float never becomes a price', async () => {
    // The whole reason the price is a string on the wire (design D9): `12.5` as a number is a
    // binary float that is not exactly twelve and a half, and accepting it here would mean
    // converting it and storing the result of that conversion.
    expect(await failures(CreateProductDto, { ...VALID_CREATE, price: 12.5 })).toContain('price');
  });
});

describe('CreateProductDto accepts a whole, non-negative quantity', () => {
  it('accepts zero, which is a real stock count', async () => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, quantity: 0 })).toEqual([]);
  });

  it('accepts a large count', async () => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, quantity: 10_000 })).toEqual([]);
  });

  it('refuses a negative count', async () => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, quantity: -1 })).toContain(
      'quantity',
    );
  });

  it('refuses a fractional count', async () => {
    expect(await failures(CreateProductDto, { ...VALID_CREATE, quantity: 2.5 })).toContain(
      'quantity',
    );
  });

  it('refuses a count written as a string', async () => {
    // `transform` is on but implicit conversion is not, so `"5"` stays a string. This is what
    // keeps a form that submitted text from being silently accepted as a number.
    expect(await failures(CreateProductDto, { ...VALID_CREATE, quantity: '5' })).toContain(
      'quantity',
    );
  });
});

describe('UpdateProductDto', () => {
  it('accepts an empty body, which changes nothing', async () => {
    expect(await failures(UpdateProductDto, {})).toEqual([]);
  });

  it.each(['name', 'price', 'quantity', 'category', 'description', 'photoUrl', 'published'])(
    'accepts a body carrying only %s',
    async (field) => {
      const value: Record<string, unknown> = {
        name: 'Cartaz A3',
        price: '12.50',
        quantity: 5,
        category: 'Cartazes',
        description: null,
        photoUrl: null,
        published: false,
      };

      expect(await failures(UpdateProductDto, { [field]: value[field] })).toEqual([]);
    },
  );

  it('refuses a name of null, rather than passing it to the database', async () => {
    // The reason the non-nullable fields use `@ValidateIf` rather than `@IsOptional()`: with
    // `@IsOptional()` this payload is accepted, reaches Prisma as `name: null`, and answers `500`.
    expect(await failures(UpdateProductDto, { name: null })).toContain('name');
  });

  it.each(['price', 'quantity', 'category', 'published'])('refuses %s of null', async (field) => {
    expect(await failures(UpdateProductDto, { [field]: null })).toContain(field);
  });

  it('accepts a description of null, which is how a description is cleared', async () => {
    expect(await failures(UpdateProductDto, { description: null })).toEqual([]);
  });

  it('accepts a photo of null, which is how a photo is cleared', async () => {
    expect(await failures(UpdateProductDto, { photoUrl: null })).toEqual([]);
  });

  it('applies the same price pattern as the create contract', async () => {
    expect(await failures(UpdateProductDto, { price: '12.555' })).toContain('price');
    expect(await failures(UpdateProductDto, { price: '12.50' })).toEqual([]);
  });

  it('applies the same quantity rules as the create contract', async () => {
    expect(await failures(UpdateProductDto, { quantity: -1 })).toContain('quantity');
    expect(await failures(UpdateProductDto, { quantity: 0 })).toEqual([]);
  });

  it('refuses a field the contract does not name', async () => {
    expect(await failures(UpdateProductDto, { margin: '4.00' })).toContain('margin');
  });
});
