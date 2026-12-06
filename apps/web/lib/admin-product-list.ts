/**
 * What the console's product list says about what it is showing.
 *
 * Pure functions rather than branches inside the table, for the reason `CLAUDE.md` gives: a
 * component that decides can only be used in the context where its decision is right, and a rule
 * buried in JSX is a rule the unit tier cannot reach. Everything here is a string a person reads,
 * so it is pt-BR, like every other string in this app.
 */

/**
 * Whether a product is visible to visitors, in the shop owner's words.
 *
 * "Rascunho" rather than "Não publicado" because the state is a thing a product *is* while it is
 * being prepared, not the absence of a thing it should be. The console's whole reason for existing
 * side by side with the catalogue is that these two states look different here and identical
 * nowhere else.
 */
export function publicationLabel(published: boolean): string {
  return published ? 'Publicado' : 'Rascunho';
}

/**
 * What the control that changes a product's publication state says.
 *
 * The verb for the *action*, not the state, because that is what a button does: a published product
 * offers "Despublicar". It is the counterpart of `publicationLabel`, which names the state — the
 * two are deliberately different words for the two different things, so neither the badge nor the
 * button has to be read twice to work out which is which.
 */
export function publicationActionLabel(published: boolean): string {
  return published ? 'Despublicar' : 'Publicar';
}

/**
 * What the confirmation says before a product is deleted.
 *
 * It names the product, because a dialog asking "Excluir?" about a row somebody selected is a
 * question they have to answer from memory; and it says the deletion is permanent, because it is —
 * design D11 has no soft delete, and there is nothing to restore from. Those two sentences are the
 * whole reason the dialog exists rather than the first click deleting the row.
 */
export function deleteConfirmation(productName: string): string {
  return `“${productName}” será excluído definitivamente. Isso não pode ser desfeito.`;
}

/** What to show instead of a table when there is nothing in it. */
export const EMPTY_CATALOGUE_MESSAGE =
  'O catálogo está vazio. Cadastre o primeiro produto para vê-lo aqui.';

/**
 * How many products the list holds, as a sentence.
 *
 * Pluralisation is a decision rather than a formatting detail: pt-BR changes the noun at one and
 * only at one, so the boundary is asserted at `0`, `1` and `2` rather than trusted to a template
 * that reads the same in English.
 */
export function catalogueSummary(total: number): string {
  return total === 1 ? '1 produto' : `${total} produtos`;
}
