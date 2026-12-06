import { deleteConfirmation } from '@/lib/admin-product-list';
import { writeFailureMessage } from '@/lib/failure-messages';
import { useDeleteProduct } from '@/lib/queries/products';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';

/**
 * Deleting one product, after asking.
 *
 * The dialog is shadcn's `alert-dialog`, which is Radix underneath — the reason `CLAUDE.md` forbids
 * hand-rolling one. What that buys is not the styling: focus is trapped while it is open, Escape
 * and the cancel button both close it without deleting, and the content is announced as an alert
 * dialog rather than as a stray div. It is also the *correct* dialog variant for this: a
 * confirmation with a destructive default is what `alert-dialog` is for, and a plain `dialog` would
 * be the one that looks right and reads wrong.
 *
 * The request is the mutation's own and the list refreshes because that mutation invalidates the
 * product keys, so nothing here re-fetches by hand. A failure is reported under the button, beside
 * the product it is about — including a `401`, which is a write and therefore not the cache's
 * sign-out redirect: somebody who has just confirmed a deletion is owed the sentence, not a trip to
 * the sign-in page.
 *
 * The visible word is "Excluir" in every row, so the accessible name adds the product: the button
 * says which action and the name says for what.
 */
interface DeleteProductButtonProps {
  id: string;
  name: string;
}

export function DeleteProductButton({ id, name }: DeleteProductButtonProps) {
  const remove = useDeleteProduct();

  function confirm(): void {
    remove.mutate(id);
  }

  return (
    <div className="space-y-1">
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={remove.isPending}
            aria-label={`Excluir ${name}`}
          >
            Excluir
          </Button>
        </AlertDialogTrigger>

        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>{deleteConfirmation(name)}</AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={confirm}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {remove.error != null && (
        <p role="alert" className="text-destructive text-sm">
          {writeFailureMessage(remove.error)}
        </p>
      )}
    </div>
  );
}
