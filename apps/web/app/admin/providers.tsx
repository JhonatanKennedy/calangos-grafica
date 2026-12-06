'use client';

import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { ADMIN_SIGN_IN_ROUTE } from '@/lib/admin-routes';
import { isRefusedSession, shouldRetryRead } from '@/lib/admin-session';

/**
 * The console's server-state cache, mounted once for the whole `/admin` tree.
 *
 * A client component because a `QueryClient` lives in the browser, and a *separate* file because
 * `app/admin/layout.tsx` must stay a server component — a layout that called `useState` itself
 * would drag the entire admin tree into the client bundle for no reason. The layout renders this;
 * this holds the provider.
 *
 * ## The lazy initialiser is not a style choice
 *
 * `useState(() => new QueryClient(…))` rather than `useState(new QueryClient(…))`: the second form
 * constructs a new client on every render and throws it away, because only the first render's value
 * is kept. Nothing fails loudly — the cache the components are reading from is simply a different
 * object from the one being handed back on the next render, so data refetches, invalidations are
 * lost, and the symptom is a list that occasionally ignores a write.
 *
 * ## Why the defaults are here
 *
 * `staleTime` keeps a screen that remounts from refetching the list it just had. `retry` is
 * `shouldRetryRead`, which allows one retry except for a refusal for want of a session: the
 * default is three attempts at everything, and the failure this console actually meets — nobody
 * signed in — answers `401`, which cannot change and would only delay the sign-in page. Failure to
 * reach the API at all still gets one second chance, which covers the scheduled restart and the
 * momentary network drop.
 *
 * ## Why a refused read sends the whole console to sign-in
 *
 * A read that is refused for want of a session is not a screen's failure to report — it is the
 * console having no session, and the answer is the sign-in page rather than an error message or an
 * empty list. This is the one place that decision can be made for every page at once: the handler
 * is on the cache, so a screen added later cannot forget it, which is the same reason the API's
 * guard is applied at the route prefix rather than per route.
 *
 * It is on the *query* cache only. A refused write is a different situation — somebody is looking
 * at a form they have been filling in — and the screens that submit one report it where the person
 * is, with `writeFailureMessage`, rather than navigating them away from their own typing.
 *
 * The handler closes over `router` from the first render, which is safe because Next's app-router
 * instance is created once and `useRouter` hands back that same object on every render.
 */
const QUERY_CLIENT_OPTIONS = {
  queries: {
    staleTime: 30_000,
    retry: shouldRetryRead,
  },
} as const;

export function AdminProviders({ children }: { children: ReactNode }) {
  const router = useRouter();

  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: QUERY_CLIENT_OPTIONS,
        queryCache: new QueryCache({
          onError: (error) => {
            if (isRefusedSession(error)) {
              router.replace(ADMIN_SIGN_IN_ROUTE);
            }
          },
        }),
      }),
  );

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
