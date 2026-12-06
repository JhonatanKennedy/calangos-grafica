/**
 * The ink a category is printed in on the public proof sheet.
 *
 * `category` is free text on the product — the admin may add one this table has never seen — so
 * the lookup has a defined answer for the unknown case rather than a `undefined` that would reach
 * a class name. `ink` is that answer: an uncalibrated category gets the neutral proof field, not
 * an arbitrary colour that would imply a taxonomy the data does not have.
 */
export type ProofColor = 'magenta' | 'cyan' | 'yellow' | 'ink';

/**
 * Keyed by the seeded categories, in pt-BR, because that is the exact string the API returns.
 * Two categories sharing an ink is deliberate: the field colour groups the plates by family, and
 * there are four families to three process inks.
 */
const CATEGORY_INKS: Readonly<Record<string, ProofColor>> = {
  Cartões: 'magenta',
  Cartazes: 'yellow',
  Banners: 'cyan',
  Adesivos: 'magenta',
};

const FALLBACK_INK: ProofColor = 'ink';

export function proofColor(category: string): ProofColor {
  return CATEGORY_INKS[category] ?? FALLBACK_INK;
}
