import type { AdminProduct, Product } from '../../contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { CreateProductDto } from './dto/create-product.dto';
import type { UpdateProductDto } from './dto/update-product.dto';
import { toAdminProduct, toPublicProduct } from './product.mapper';
import { ProductsRepository } from './products.repository';

/**
 * Deliberately says nothing about *which* identifier failed, and nothing about why.
 *
 * The catalog's spec requires an unpublished product to be indistinguishable from one that does
 * not exist — same status, same body. A message that echoed the identifier would make the two
 * responses differ character for character, so the identifier is kept out of it. It is the
 * caller's own input and leaks nothing on its own, which is exactly why it is the kind of thing
 * that would be added back without a test noticing; this constant is where a reader finds out
 * that it is load-bearing.
 */
const NOT_FOUND_MESSAGE = 'Product not found';

/**
 * What a product registered without a publication state becomes: a draft, not a published product.
 *
 * Named rather than written inline because it is a *rule* and not a default value — registering a
 * product must never publish it as a side effect, so a product that reaches the catalogue has
 * always been published deliberately. A `false` in the middle of an object literal reads as an
 * accident; this reads as the decision it is.
 */
const REGISTERED_PUBLISHED = false;

/**
 * Orchestration, and the only place a product rule lives.
 *
 * Two jobs, and both of them are about deciding *which* answer is correct rather than about
 * fetching one. The repository holds the predicates — it never returns an unpublished row — but
 * only the service decides that no row means `404` rather than an empty catalogue entry, and
 * only the service decides which of the two list queries a request wants.
 *
 * It is also what turns a row into the public shape. That keeps `toPublicProduct` out of the
 * repository, which knows about storage, and out of the controller, which knows about HTTP.
 */
@Injectable()
export class ProductsService {
  constructor(private readonly products: ProductsRepository) {}

  /** The catalogue, optionally narrowed to one category by exact match. */
  async listPublic(category?: string): Promise<Product[]> {
    const rows =
      category == null
        ? await this.products.findPublished()
        : await this.products.findPublishedByCategory(category);

    return rows.map((row) => toPublicProduct(row));
  }

  async findPublicById(id: string): Promise<Product> {
    const row = await this.products.findPublishedById(id);

    // Unpublished and nonexistent are the same answer on purpose: telling a visitor that a
    // product exists but is not published would leak the shop's drafts.
    if (row == null) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return toPublicProduct(row);
  }

  /*
   * The admin's half, below. It differs from the half above in exactly two ways, and both of them
   * are the point of having a second surface at all: nothing here filters on `published`, and
   * everything here answers through `toAdminProduct` instead of `toPublicProduct`.
   *
   * What is *shared* is the deciding. The repository reports what is stored — including "nothing"
   * — and this class turns that into an answer: `404` here, an empty catalogue there. The
   * controller above only ever sees a DTO and a status code.
   */

  /** Every product, published or not, in name order. */
  async listAll(): Promise<AdminProduct[]> {
    const rows = await this.products.findAll();

    return rows.map((row) => toAdminProduct(row));
  }

  /**
   * One product for the console, whatever its publication state.
   *
   * Deliberately *not* the same call as `findPublicById`: that one asks for a published product and
   * receives nothing for a draft, which is right for a visitor and wrong for the person editing
   * the draft. The two routes disagree about what "exists" means, so they ask different questions.
   */
  async findById(id: string): Promise<AdminProduct> {
    const row = await this.products.findById(id);

    if (row == null) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return toAdminProduct(row);
  }

  /**
   * Registers a product, as a draft unless the caller asked for it to be published.
   *
   * The fields are named one by one rather than spread from the DTO, which is what keeps the
   * contract and the columns from being the same list by accident: a field added to the DTO does
   * not reach the database until somebody writes it here, and a field that is *not* on the DTO
   * cannot arrive from a request at all.
   */
  async create(input: CreateProductDto): Promise<AdminProduct> {
    const row = await this.products.create({
      name: input.name,
      description: input.description ?? null,
      price: input.price,
      photoUrl: input.photoUrl ?? null,
      quantity: input.quantity,
      category: input.category,
      published: input.published ?? REGISTERED_PUBLISHED,
    });

    return toAdminProduct(row);
  }

  /**
   * Applies the fields the caller sent, and only those.
   *
   * This is where the publication state is applied, and that is the requirement rather than a
   * detail of the implementation: `PATCH` carries `published` in the same body as everything else,
   * but turning publication on or off is a state transition the service owns, not a column the
   * controller writes through. The controller never sees the row, so it could not write it through
   * even if a later change wanted it to.
   *
   * The presence test is `!== undefined` and not falsiness, deliberately. `0`, `''` and `false` are
   * all real values here — a quantity of zero, an empty description, an explicit unpublish — and a
   * truthiness check would treat every one of them as "the caller said nothing", which is the
   * exact bug `??` exists to avoid elsewhere in this file.
   */
  async update(id: string, changes: UpdateProductDto): Promise<AdminProduct> {
    const row = await this.products.update(id, toRowChanges(changes));

    // The repository reports a missing row as `null` rather than as an exception, so this is the
    // one place that decides it means `404` rather than a new product.
    if (row == null) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return toAdminProduct(row);
  }

  /**
   * Removes a product, answering with what was removed.
   *
   * The removed row is returned rather than discarded so that the route has something to report:
   * a `DELETE` that succeeds and says nothing is indistinguishable, in a response log, from one
   * that was refused. It is also what makes the missing case a plain `null` to turn into a `404`.
   */
  async remove(id: string): Promise<AdminProduct> {
    const row = await this.products.remove(id);

    if (row == null) {
      throw new NotFoundException(NOT_FOUND_MESSAGE);
    }

    return toAdminProduct(row);
  }
}

/**
 * The row changes an update asks for, with nothing in it the caller did not send.
 *
 * A module-level function rather than a method: it holds no state and depends on nothing, and
 * keeping it out of the class is what makes "which fields can this route write?" answerable by
 * reading one small block instead of the whole service.
 *
 * The `if` per field is flat and repetitive on purpose. The alternatives — a loop over the DTO's
 * keys, `Object.fromEntries(Object.entries(changes).filter(…))` — would accept any field the DTO
 * ever grows, including one this route has no business writing, which is the failure mode an
 * explicit list prevents. The cost is that a new field is written twice, and that cost is the
 * same one `UpdateProductDto` accepts rather than paying for `PartialType` (design D8).
 */
function toRowChanges(changes: UpdateProductDto): Prisma.ProductUpdateInput {
  const data: Prisma.ProductUpdateInput = {};

  if (changes.name !== undefined) {
    data.name = changes.name;
  }

  if (changes.description !== undefined) {
    data.description = changes.description;
  }

  if (changes.price !== undefined) {
    data.price = changes.price;
  }

  if (changes.photoUrl !== undefined) {
    data.photoUrl = changes.photoUrl;
  }

  if (changes.quantity !== undefined) {
    data.quantity = changes.quantity;
  }

  if (changes.category !== undefined) {
    data.category = changes.category;
  }

  if (changes.published !== undefined) {
    data.published = changes.published;
  }

  return data;
}
