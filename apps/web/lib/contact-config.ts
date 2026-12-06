import { normalizeInstagramHandle, parseWhatsAppNumber } from './contact';

export interface ContactConfig {
  /** The number `wa.me` accepts, or `null` when none was configured or it was invalid. */
  whatsapp: string | null;
  /** The handle without its `@`, or `null` when none was configured or it was invalid. */
  instagram: string | null;
}

/**
 * The shop's public contact channels, read on the server.
 *
 * Both values end up in the HTML a visitor receives, so they are public by definition and need
 * no `NEXT_PUBLIC_` prefix; keeping the read here instead of in a client bundle also means the
 * key names stay a server concern. A channel that fails to parse becomes `null`, and every
 * caller treats `null` as "do not render this link" rather than as an error.
 */
export function readContactConfig(): ContactConfig {
  return {
    whatsapp: parseWhatsAppNumber(process.env.WHATSAPP_PHONE),
    instagram: normalizeInstagramHandle(process.env.INSTAGRAM_HANDLE),
  };
}
