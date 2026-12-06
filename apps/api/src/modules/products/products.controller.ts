import type { AdminProduct, Product } from '../../contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { ListProductsQueryDto } from './dto/list-products-query.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductsService } from './products.service';

/*
 * Both of this domain's surfaces, in one file and on purpose.
 *
 * The rule this file is arranged around is the one `CLAUDE.md` calls the most important in the
 * repo: `/api/public/*` is unauthenticated and `/api/admin/*` is not. Putting the two controllers
 * side by side makes that boundary readable in one screen — the class below has no guard, no
 * cookie and no session, and the class at the bottom is covered by the prefix-level guard without
 * either of them mentioning it.
 *
 * What `AdminProductsController` deliberately does *not* contain is just as load-bearing: no
 * `@UseGuards`, because a guard applied per-route is a guard a future route can forget, and no
 * publication filtering, because the console's whole job is to show and change drafts.
 */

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

/**
 * The catalogue's write side, behind the admin prefix.
 *
 * Every route here answers through `toAdminProduct`, so what a request sees includes `published`
 * and the two timestamps — the fields the public surface has no business returning. That is a
 * response-shape decision made in the mapper, one layer down; this class only picks the status
 * code and the route.
 *
 * ## The session
 *
 * There is no auth code here, and that is the point rather than an omission. `AdminAuthGuard` is
 * registered as an `APP_GUARD`, so it runs before every handler in the application, and it is the
 * guard — not this file — that refuses a request with no valid cookie. Adding `@UseGuards` here
 * would be a second, weaker copy of a rule that already applies at the prefix.
 *
 * The cookie is `Path=/api/admin`, so the browser sends it to these routes and to no public one.
 * Nothing in this class reads it or sets it; by the time a method below runs, the identity has
 * already been decided.
 *
 * ## Identifiers
 *
 * `ParseUUIDPipe` is on every `:id`, for the same reason as on the public lookup: a malformed
 * identifier is refused as a `400` at the edge rather than reaching Prisma and surfacing as a
 * `500`. Note that it runs *before* the handler, so a malformed id never causes a lookup — which
 * is what lets the "unknown id" tests assert a `404` without a malformed one muddying them.
 */
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  /**
   * Every product, published or not.
   *
   * Unlike the public list, this one takes no query and has no category filter: the console
   * filters in the URL over the list it already has (design D12), so a filter here would be a
   * second definition of the same thing.
   */
  @Get()
  list(): Promise<AdminProduct[]> {
    return this.products.listAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<AdminProduct> {
    return this.products.findById(id);
  }

  /**
   * Registers a product. `201` is Nest's default for `@Post`, and it is also what the
   * `product-management` spec requires, so it is stated nowhere here rather than restated — the
   * integration test is what holds it.
   *
   * The publication state, when the body carries one, is applied by the service. A body without it
   * registers a draft (design D6).
   */
  @Post()
  create(@Body() body: CreateProductDto): Promise<AdminProduct> {
    return this.products.create(body);
  }

  /**
   * Applies the fields the body carries and leaves the rest alone.
   *
   * `PATCH` rather than `PUT`, because a `PUT` would have to accept a whole product and would
   * therefore be the route that silently unpublishes something by omission. Carrying `published`
   * in the same body as the other fields is deliberate: publishing and unpublishing are
   * transitions the service owns (design D4), and one route that owns all of them is one place for
   * a future rule to land.
   */
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateProductDto,
  ): Promise<AdminProduct> {
    return this.products.update(id, body);
  }

  /**
   * Removes a product and answers with the row that was removed.
   *
   * `200` with a body rather than `204`: the console shows what it removed, and the web app's
   * request helper then has one success shape to handle rather than an empty-body special case.
   * A hard delete with no tombstone — nothing references a product (design D11).
   */
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<AdminProduct> {
    return this.products.remove(id);
  }
}
