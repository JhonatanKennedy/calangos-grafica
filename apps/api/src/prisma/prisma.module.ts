import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * Global, like `AppConfigModule`: there is exactly one connection for the whole process, and a
 * feature module re-importing this to reach its repository would be wiring that says nothing.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
