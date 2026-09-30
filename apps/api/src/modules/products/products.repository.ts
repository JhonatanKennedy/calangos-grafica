import { Injectable } from '@nestjs/common';
import type { Product as ProductRow } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Every Prisma query this domain runs, and nothing else — no branching, no decision about what
 * a missing row means.
 *
 * Two things about the shape are deliberate rather than incidental:
 *
 * - `published: true` is in every `where`, including the id lookup. An unpublished product is
 *   not fetched and then rejected; it is never loaded, so no caller can forget to check. Note
 *   that `published` is a *filter* here and not data the public surface may return: every row
 *   these methods can produce is published, which is why the mapper ignores the column.
 * - These return Prisma's row, aliased `ProductRow`, rather than anything the public may see.
 *   Turning a row into the public shape is `product.mapper.ts`, and it happens in the service —
 *   one step above, where the decision about what to do with a row already lives.
 *
 * The id lookup is `findFirst` rather than `findUnique` plus a check for exactly that reason:
 * the query answers with a row the public may have, or with nothing.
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
}
