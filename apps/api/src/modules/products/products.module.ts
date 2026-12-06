import { Module } from '@nestjs/common';
import { AdminProductsController, ProductsController } from './products.controller';
import { ProductsRepository } from './products.repository';
import { ProductsService } from './products.service';

/**
 * Not importing `PrismaModule`: it is `@Global()`, so the repository reaches `PrismaService`
 * without every feature module restating that it needs a database.
 *
 * Both controllers are listed here and neither imports the auth module: the guard that covers
 * `AdminProductsController` is registered globally by `AuthModule`, so this module needs no edge
 * to it and no route of its own can be added without the guard already applying.
 */
@Module({
  controllers: [ProductsController, AdminProductsController],
  providers: [ProductsService, ProductsRepository],
  exports: [ProductsRepository],
})
export class ProductsModule {}
