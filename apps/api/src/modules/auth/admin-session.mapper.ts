import type { AdminSession } from '../../contracts';
import type { User as UserRow } from '@prisma/client';

/**
 * Turns the stored account into the only shape `/api/admin/auth/me` is allowed to return.
 *
 * One field, so the mapper looks like ceremony — and it is the same ceremony `toPublicProduct`
 * performs, for the same reason. The row it is handed carries `passwordHash` and `tokenVersion`,
 * and the `admin-auth` spec has a scenario of its own for "no password material is reported".
 * Returning something built from the row means a column added later is invisible until somebody
 * edits this function, whereas returning the row would put it on the wire by default. With a
 * `User` this small, that difference is easy to lose by writing `return row` once.
 *
 * `username` and nothing else. There is one account and no roles, so an `id` or a role would
 * describe a permission this system cannot have; the caller wants to know *who*, which is the
 * username.
 */
export function toAdminSession(row: UserRow): AdminSession {
  return { username: row.username };
}
