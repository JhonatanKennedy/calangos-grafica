import { Injectable } from '@nestjs/common';
import type { User } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Every Prisma query over the admin account, and nothing else.
 *
 * The same split as `products.repository.ts`, and for the same reason: this layer answers "what
 * is stored", and the service above it decides what a missing row *means*. Neither method here
 * knows that a user who does not exist should produce a `401` rather than a `404`.
 *
 * Both lookups go through `findUnique` on a unique column — `username` is `@unique` in the
 * schema and `id` is the primary key — so there is no filter to get wrong and no possibility of
 * two rows matching.
 *
 * It returns Prisma's row rather than a narrowed shape. Nothing here reaches a response body:
 * `passwordHash` is read by `AuthService` and compared, never returned, and `tokenVersion` is
 * compared inside the guard. Neither is ever named by a DTO.
 */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The account signing in, or `null`. The caller decides which of the two it is. */
  findByUsername(username: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { username } });
  }

  /**
   * The account a session token claims to belong to.
   *
   * This is a read on every authorized request, which is the price of the `tokenVersion` check:
   * the version stored here is what a password change moves, so a guard that trusted the version
   * inside the token would accept a token the account has already revoked. Reading it is what
   * makes the revocation real.
   */
  findById(id: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id } });
  }
}
