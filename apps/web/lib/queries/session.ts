'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  parseAdminSession,
  SESSION_PATH,
  SIGN_IN_PATH,
  type SignInCredentials,
} from '@/lib/admin-session';
import { apiRequest, ApiError, UNAUTHORIZED_STATUS } from '@/lib/api';

/**
 * Whether a session exists, and how one is established.
 *
 * `useSession` is the console's only answer to "is somebody signed in", and it asks the server
 * every time rather than reading anything the browser holds — it cannot: the cookie is
 * `HttpOnly`. A console page whose requests were refused therefore has a single way to notice, and
 * it is the `401` this hook turns into `null`.
 *
 * That translation is the whole reason `ApiError` carries a status. `401` from `/me` is not a
 * failure of the console; it is the answer "nobody is signed in", and only the status can say so.
 *
 * ## Retrying a refusal would be wrong
 *
 * `retry: false` because there is nothing to retry: a `401` is a settled answer, and the default of
 * three attempts with backoff would keep the sign-in page hidden for a second and a half behind a
 * spinner that resolves to the same refusal.
 */

/** The one key for the session. Exported so no component writes `['session']` of its own. */
export const sessionKey = ['session'] as const;

export function useSession() {
  return useQuery({
    queryKey: sessionKey,
    queryFn: async () => {
      try {
        return parseAdminSession(await apiRequest(SESSION_PATH));
      } catch (error) {
        if (error instanceof ApiError && error.status === UNAUTHORIZED_STATUS) {
          return null;
        }

        throw error;
      }
    },
    retry: false,
  });
}

/**
 * Signs in, and answers with the account.
 *
 * The session key is invalidated rather than written from this response, because the sign-in route
 * establishing a cookie and *this* app knowing about it are two different claims. Invalidating
 * makes the console ask `/me` again, which is the same question a reload asks, and answers it from
 * the server rather than from the body of a request that was made before the cookie existed in the
 * browser's store.
 */
export function useSignIn() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (credentials: SignInCredentials) =>
      parseAdminSession(await apiRequest(SIGN_IN_PATH, { method: 'POST', body: credentials })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: sessionKey }),
  });
}
