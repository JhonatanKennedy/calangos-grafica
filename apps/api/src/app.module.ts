import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/config.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { ProductsModule } from './modules/products/products.module';
import { PrismaModule } from './prisma/prisma.module';

/**
 * Importing `AuthModule` is what turns the admin guard on. Its `APP_GUARD` provider is picked up
 * from whatever module declares it, so this one line is the difference between the whole
 * `/api/admin` prefix being protected and none of it being — which is why the integration tests
 * reach for an admin path without a cookie rather than trusting this file to be read.
 */
@Module({
  imports: [AppConfigModule, PrismaModule, HealthModule, ProductsModule, AuthModule],
})
export class AppModule {}
