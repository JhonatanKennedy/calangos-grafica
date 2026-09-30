import { headers } from 'next/headers';

const DEFAULT_PROTOCOL = 'http';
const FORWARDED_PROTOCOL_HEADER = 'x-forwarded-proto';
const HOST_HEADER = 'host';

/**
 * This server's own origin, as the request that is being rendered arrived.
 *
 * Server-side fetches address the API through here rather than through `API_ORIGIN`, so they
 * travel the same `/api/:path*` rewrite the browser uses. That keeps the rewrite the single
 * definition of where the API lives, and it means a misconfigured rewrite fails visibly during
 * rendering rather than only in the browser.
 *
 * Reading the request headers is also what makes a route dynamic, which is what keeps these
 * fetches from running during `next build`, where no API is listening.
 */
export async function requestOrigin(): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get(HOST_HEADER);

  if (host === null) {
    throw new Error('Could not determine the request host to reach the API through this server.');
  }

  const protocol = requestHeaders.get(FORWARDED_PROTOCOL_HEADER) ?? DEFAULT_PROTOCOL;

  return `${protocol}://${host}`;
}
