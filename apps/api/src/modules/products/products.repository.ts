import { Injectable } from '@nestjs/common';
import { Prisma, type Product as ProductRow } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Prisma's code for "the row this statement named does not exist".
 *
 * Named here because it is the one piece of Prisma's vocabulary the layer above must never learn:
 * `AuthService` and `ProductsService` decide what a *missing row* means, and they can only decide
 * that if the repository hands them `null` instead of an exception with a vendor code in it.
 */
const RECORD_NOT_FOUND = 'P2025';

/**
 * Whether an error is Prisma's "no such row".
 *
 * Checked by class and code rather than by message, and anything else is rethrown: a unique
 * constraint violation is a different thing entirely and must not be quietly reported as `404`.
 */
function isMissingRow(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === RECORD_NOT_FOUND;
}

/**
 * Every Prisma query this domain runs, and nothing else — no branching, no decision about what
 * a missing row means.
 *
 * Two things about the shape are deliberate rather than incidental:
 *
 * - `published: true` is in every `where` on the public half, including the id lookup. An
 *   unpublished product is not fetched and then rejected; it is never loaded, so no caller can
 *   forget to check. Note that `published` is a *filter* there and not data the public surface
 *   may return: every row those methods can produce is published, which is why that mapper can
 *   ignore the column. The admin half, further down, does the opposite on purpose.
 * - These return Prisma's row, aliased `ProductRow`, rather than anything a caller may see.
 *   Turning a row into either response shape is `product.mapper.ts`, and it happens in the
 *   service — one step above, where the decision about what to do with a row already lives.
 *
 * The public id lookup is `findFirst` rather than `findUnique` plus a check for exactly that
 * reason: the query answers with a row the public may have, or with nothing.
 */
@Injectable()
export class ProductsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The whole catalogue: published products, ordered the way every list is ordered. */
  findPublished(): Promise<ProductRow[]> {
    return this.prisma.product.findMany({
      where: { published: true },
      orderBy: { name: 'asc' },
    });
  }

  /** The same list, narrowed to one category by exact match. */
  findPublishedByCategory(category: string): Promise<ProductRow[]> {
    return this.prisma.product.findMany({
      where: { published: true, category },
      orderBy: { name: 'asc' },
    });
  }

  findPublishedById(id: string): Promise<ProductRow | null> {
    return this.prisma.product.findFirst({ where: { id, published: true } });
  }

  /*
   * The admin's half of the same domain, below. The difference that runs through all of it is
   * `published`: it is a filter in every method above and absent from every method here, because
   * the console's whole job is to show and change products the public may not see.
   *
   * It is still the same repository, and deliberately not a second `products-admin.repository.ts`.
   * These are queries over one table answering one schema; splitting them would put two definitions
   * of "ordered by name" in the codebase and give a future change two places to forget.
   */

  /** Every product, published or not, in the order every list in this API is ordered. */
  findAll(): Promise<ProductRow[]> {
    return this.prisma.product.findMany({ orderBy: { name: 'asc' } });
  }

  /**
   * One product by identifier, whatever its publication state.
   *
   * `findUnique` rather than the `findFirst` above, because there is no second predicate to
   * evaluate: the admin may see any row, so the primary key is the entire query.
   */
  findById(id: string): Promise<ProductRow | null> {
    return this.prisma.product.findUnique({ where: { id } });
  }

  /** Stores a new product and answers with the row as stored, defaults and all. */
  create(data: Prisma.ProductCreateInput): Promise<ProductRow> {
    return this.prisma.product.create({ data });
  }

  /**
   * Applies a change to a product, or answers `null` if there is no such row.
   *
   * `update` throws when the row is missing, and the catch below is what keeps that exception from
   * becoming the service's problem: Prisma's "P2025" is a storage detail, and a service that
   * branched on it would be a service that knows which ORM this is. Answering `null` instead lets
   * the caller decide — which is what `PATCH` does, by turning it into a `404`.
   *
   * Doing it this way rather than with a read-then-write is what makes the answer honest under a
   * concurrent delete: the count of rows that statement changed is zero or one, and nothing is
   * inferred from a query that happened beforehand.
   */
  async update(id: string, data: Prisma.ProductUpdateInput): Promise<ProductRow | null> {
    try {
      return await this.prisma.product.update({ where: { id }, data });
    } catch (error) {
      if (isMissingRow(error)) {
        return null;
      }

      throw error;
    }
  }

  /**
   * Removes a product and answers with the row that was removed, or `null` if there was none.
   *
   * The row is returned rather than a boolean because `DELETE` has to distinguish "removed" from
   * "was never there" — one is a success and one is a `404` — and because a caller that wants to
   * say *what* it removed should not have to read it first. Same trade as `update` above: a hard
   * delete, with no tombstone, because nothing references a product (design D11).
   */
  async remove(id: string): Promise<ProductRow | null> {
    try {
      return await this.prisma.product.delete({ where: { id } });
    } catch (error) {
      if (isMissingRow(error)) {
        return null;
      }

      throw error;
    }
  }
}
