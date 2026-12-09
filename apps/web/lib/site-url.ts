/**
 * The absolute origin the public site publishes as its own.
 *
 * Canonical links, Open Graph images, sitemap entries and structured-data URLs must be absolute,
 * and the request's own `Host` is not a stable answer to "what is this site's address" — it is
 * whatever hostname a proxy happened to forward. `SITE_URL` is the deployment's answer; the
 * default is the address the web app listens on locally, so a checkout without `.env` still emits
 * valid absolute URLs.
 */
const DEFAULT_SITE_URL = 'http://localhost:3001';

const ALLOWED_PROTOCOLS: readonly string[] = ['http:', 'https:'];

/**
 * Normalizes a configured origin, falling back to the local default when it is absent or could
 * not produce a canonical URL.
 *
 * The fallback is deliberate rather than an error: `metadataBase` throws on a malformed URL, which
 * would take down every page for a configuration mistake that only affects absolute links.
 */
export function buildSiteUrl(configured: string | undefined): string {
  const candidate = configured?.trim() ?? '';

  if (candidate === '') {
    return DEFAULT_SITE_URL;
  }

  try {
    const url = new URL(candidate);

    if (!ALLOWED_PROTOCOLS.includes(url.protocol)) {
      return DEFAULT_SITE_URL;
    }

    return url.origin;
  } catch {
    return DEFAULT_SITE_URL;
  }
}

/** The configured origin for this process. Server-only: it reads `process.env` at call time. */
export function siteUrl(): string {
  return buildSiteUrl(process.env.SITE_URL);
}

/** Resolves a site-relative path against an origin; an already absolute URL passes through. */
export function joinUrl(origin: string, path: string): string {
  return new URL(path, `${origin}/`).href;
}

/** Resolves a site-relative path against the configured origin. */
export function absoluteUrl(path: string): string {
  return joinUrl(siteUrl(), path);
}
