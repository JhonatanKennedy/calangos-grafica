import type { Product } from '@calangos/shared';
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { ProductsService } from './products.service';

/**
 * HTTP in, HTTP out. It knows its two routes, its DTO and its status codes, and nothing else —
 * there is no Prisma import here and no rule, which is what keeps the layering honest and what
 * lets the service be tested without a port.
 *
 * Both routes sit under `public/`, the documented unauthenticated prefix, so they are covered
 * by the same prefix-level boundary the health route is. Nothing here reads or sets a cookie:
 * there is no session on this surface.
 */
@Controller('public/products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Query() query: ListProductsQueryDto): Promise<Product[]> {
    return this.products.listPublic(query.category);
  }

  /**
   * `ParseUUIDPipe` rejects a malformed identifier with `400` here, at the edge, before the
   * service is entered — which is what lets the service treat every identifier it receives as
   * well-formed. Without it, a non-UUID would reach Postgres and fail as a `500`.
   */
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<Product> {
    return this.products.findPublicById(id);
  }
}
