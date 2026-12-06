import { UnauthorizedException, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { User } from '@prisma/client';
import { UNAUTHORIZED_MESSAGE } from './auth.guard';
import type { GuardedRequest } from './http';

/**
 * The account the guard verified, for a handler that needs to know who is asking.
 *
 * A parameter decorator rather than a second verification inside the handler: the guard has
 * already loaded the row to compare its `tokenVersion`, so re-reading the cookie and the token
 * here would repeat a database round-trip on every request to say something the request already
 * knows. The guard puts the row on the request and this reads it back off — which is the whole
 * of what this file does.
 *
 * It throws rather than returning `undefined` when the guard has not run. `request.account` is
 * optional because it is absent on the public surface and on the one exempt route, so the type
 * admits a `undefined` that a handler cannot do anything sensible with. A decorator that
 * returned it would push a null check into every use; refusing here means the handler can treat
 * its parameter as a real account, and a misuse of this decorator outside the guarded prefix
 * fails closed with the same `401` the guard would have given.
 */
export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): User => {
    const request = context.switchToHttp().getRequest<GuardedRequest>();

    if (request.account == null) {
      throw new UnauthorizedException(UNAUTHORIZED_MESSAGE);
    }

    return request.account;
  },
);
