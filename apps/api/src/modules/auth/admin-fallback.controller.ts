import { All, Controller, NotFoundException } from '@nestjs/common';

/**
 * The routes that make the admin boundary hold on paths that do not exist.
 *
 * This file exists because of how Nest applies guards: a guard is attached to a *route*, so it
 * runs only when a request has already matched a handler. A path under `/api/admin` that matches
 * nothing — a typo, a route that was removed, a probe — never enters a guard chain at all, and
 * Express answers `404`. The `admin-auth` requirement *"an admin path matching no route is still
 * refused"* is therefore not something the guard can deliver on its own, however it is registered.
 *
 * So the prefix gets handlers that match everything, whose only job is to be matched. The guard
 * then runs as it does for any other admin route and refuses a caller without a session with
 * `401`; a caller *with* a session falls through and is told `404`, which is the truth they have
 * earned the right to hear. The distinction the requirement protects is exactly that: an
 * unauthenticated caller learns nothing about which admin routes exist.
 *
 * There are two, because one cannot do it. `{*splat}` is a wildcard whose group is optional, but
 * the separator before it is not: it matches `/api/admin/` and `/api/admin/anything`, not the bare
 * `/api/admin`. Express would answer that one `404` while its trailing-slash twin was refused —
 * the same path answered two ways depending on a character the guard itself ignores, since
 * `normalizePath` exists precisely so those two are one path. `@All()` on the controller closes
 * it, and the pair covers exactly the surface `isAdminPath` defines.
 *
 * **They must be registered last, within a module imported last.** Express matches routes in
 * registration order, so a wildcard declared before a real route shadows it — `/api/admin/auth/login`
 * disappearing into this handler would be a very confusing bug. `AuthModule` lists this controller
 * after `AuthController`, and `AppModule` imports `AuthModule` last. The failure mode is noisy
 * rather than silent, which is why the ordering is acceptable: a shadowed admin route answers `404`
 * where its own integration test expects `200`, and no test of this file would have to be involved.
 *
 * The thrown exception carries no message of its own, on purpose. It is not describing a missing
 * *resource* — it is the router's own "there is nothing here", and Nest's default
 * `NotFoundException` body says precisely that without this file inventing a wording that would
 * then have to be kept in step with every other `404` in the API.
 */
@Controller('admin')
export class AdminFallbackController {
  /** The prefix itself, with or without its trailing slash. */
  @All()
  notFoundAtPrefix(): never {
    throw new NotFoundException();
  }

  /** Anything below it that no other controller claimed. */
  @All('{*splat}')
  notFoundBelowPrefix(): never {
    throw new NotFoundException();
  }
}
