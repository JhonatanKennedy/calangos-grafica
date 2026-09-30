import { Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

/** The env var the connection string comes from. Named once so it is spelled the same everywhere. */
const DATABASE_URL_KEY = 'DATABASE_URL';

/**
 * The database connection, and nothing else.
 *
 * It is not a repository: a repository holds queries, and this holds the connection those
 * queries run on. It sits below the repository in the layering, which is why it lives beside
 * `config/` rather than inside a domain module.
 *
 * The adapter is what a Cloud SQL connector eventually replaces — the deploy constraints call
 * for a singleton client behind an explicit `connection_limit`, and that is a change to the two
 * lines below rather than to anything above them.
 *
 * `ConfigService` rather than `process.env`: the URL is configuration, and reading it here
 * keeps the "never read `process.env` in a service" rule true for the one service that has an
 * excuse to.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor(config: ConfigService) {
    // A local, not `this`: nothing may touch `this` before `super()` runs, and the adapter has
    // to be constructed from the connection string first.
    const connectionString = config.getOrThrow<string>(DATABASE_URL_KEY);

    super({ adapter: new PrismaPg({ connectionString }) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  /**
   * Closing the pool on shutdown matters here more than in most apps: this process may be a
   * Cloud Run instance scaling to zero, and a connection left open is one the instance cap
   * still counts.
   */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
