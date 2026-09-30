import type { Product } from '@calangos/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { toPublicProduct } from './product.mapper';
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
}
