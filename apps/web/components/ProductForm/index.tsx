'use client';

import { useState, type FormEvent } from 'react';
import { writeFailureMessage } from '@/lib/failure-messages';
import { SUBMIT_PENDING_LABEL, type ProductFormValues } from '@/lib/product-form';
import { Button } from '@/components/ui/button';
import { ProductFields, type TextFieldName } from './ProductFields';

/**
 * The product form: the values, the fields, and the button that submits them.
 *
 * It is one component for creating and for changing a product because the fields are the same and
 * the difference between the two screens is what happens *after* a submit — which is the parent's
 * job, and arrives here as an `onSubmit`. The alternative, a form that knew which route it was
 * posting to, would be two components whose field lists would drift.
 *
 * ## What it holds
 *
 * The values, in `useState`, as the text and checkbox the browser gives back. That is the local
 * form state `CLAUDE.md` sanctions and nothing more: no copy of anything the server owns, and no
 * session state, because the session is the `HttpOnly` cookie.
 *
 * `useState(initial)` reads its argument exactly once, so a change to `initial` later does not
 * reset what somebody has typed. Both callers mount this only once the values exist — the create
 * screen has them from the first render, the edit screen waits for the product and keys this by its
 * identifier — so no effect has to sync props into state, which is the pattern that would make a
 * refetch overwrite an edit in progress.
 *
 * ## What it does not do
 *
 * It does not build a payload: `toCreatePayload` and `toUpdatePayload` in `lib/product-form.ts` do
 * that, and which of the two is used is the parent's decision. It does not decide where a success
 * leads either. What it owns is the failure, because that is the message a person who just pressed
 * the button has to read — and it is the same sentence on both screens, which is the other reason
 * for one component here.
 */
interface ProductFormProps {
  initial: ProductFormValues;
  /** What the button says: "Cadastrar" on one screen, "Salvar" on the other. */
  submitLabel: string;
  onSubmit: (values: ProductFormValues) => void;
  isPending: boolean;
  /** Whatever the mutation failed with, translated here into a sentence to show. */
  error: unknown;
}

export function ProductForm({
  initial,
  submitLabel,
  onSubmit,
  isPending,
  error,
}: ProductFormProps) {
  const [values, setValues] = useState(initial);

  function setText(field: TextFieldName, value: string): void {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function setPublished(published: boolean): void {
    setValues((current) => ({ ...current, published }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    // The form is submitted through `onSubmit` rather than by the browser, so the page never
    // reloads and the values reach the caller as values.
    event.preventDefault();

    onSubmit(values);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
      <ProductFields
        values={values}
        onTextChange={setText}
        onPublishedChange={setPublished}
        disabled={isPending}
      />

      {error != null && (
        <p role="alert" className="text-destructive text-sm">
          {writeFailureMessage(error)}
        </p>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending ? SUBMIT_PENDING_LABEL : submitLabel}
      </Button>
    </form>
  );
}
