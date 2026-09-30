import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import type { NextConfig } from 'next';

/**
 * One origin in development. The browser calls relative `/api/*` URLs and Next proxies them onto
 * the API, so the browser never addresses the API cross-origin. Production puts both services
 * behind one hostname for the same reason, which is what keeps the future auth cookie
 * first-party; see design D7.
 *
 * `.env` lives at the repository root while Next runs with the workspace as its working
 * directory, so the path is resolved from this file rather than from `process.cwd()`. Next only
 * reads env files from its own directory.
 */
const REPO_ROOT = resolve(__dirname, '../..');
const ENV_FILE = resolve(REPO_ROOT, '.env');

const DEFAULT_API_ORIGIN = 'http://localhost:3000';

if (existsSync(ENV_FILE)) {
  process.loadEnvFile(ENV_FILE);
}

const apiOrigin = process.env.API_ORIGIN ?? DEFAULT_API_ORIGIN;

const nextConfig: NextConfig = {
  /**
   * Next 16 writes its own `AGENTS.md` and a `CLAUDE.md` that points at it, on every `next dev`.
   * This repository documents itself in one root `CLAUDE.md`; a second one inside `apps/web`
   * would compete with it and be regenerated on each start.
   */
  agentRules: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
